$ErrorActionPreference = 'Stop'

$root = 'D:\maxichen'
$privateRoot = 'D:\maxichen-private'
$caddyPath = Join-Path $privateRoot 'caddy\caddy.exe'
$caddyFile = Join-Path $root 'deploy\Caddyfile'
$authFile = Join-Path $privateRoot 'web-auth.json'
$readyMarker = Join-Path $privateRoot 'caddy-public-ready'
$getPort = {
  param([string]$Name, [int]$Default)
  $raw = [Environment]::GetEnvironmentVariable($Name)
  if ([string]::IsNullOrWhiteSpace($raw)) { return $Default }
  $port = 0
  if (-not [int]::TryParse($raw, [ref]$port) -or $port -lt 1 -or $port -gt 65535) {
    throw "Invalid port in $Name."
  }
  return $port
}
$appPorts = @(
  (& $getPort 'WEB_PORT_MAIN' 7777),
  (& $getPort 'WEB_PORT_ADMIN' 5663),
  (& $getPort 'WEB_PORT_PRIVATEBOT' 1910),
  (& $getPort 'WEB_PORT_CODE' 2521),
  (& $getPort 'WEB_PORT_WORLD' 1716)
)
$expectedAddresses = @('127.0.0.1', '10.0.5.112')
$expectedListenerCount = $appPorts.Count * $expectedAddresses.Count
$proxyPorts = @(80, 443)
$expectedPublicIp = '193.111.249.190'
$domains = @('maxichen.de', 'admin.maxichen.de', 'privatebot.maxichen.de', 'code.maxichen.de', 'world.maxichen.de')

if (-not (Test-Path $readyMarker)) {
  Write-Output 'Caddy stays stopped until DNS and router forwarding are verified.'
  return
}
if (-not (Test-Path $authFile) -or -not (Test-Path $caddyPath) -or -not (Test-Path $caddyFile)) {
  throw 'Private auth data, Caddy executable, or Caddy configuration is missing.'
}

$appListeners = @(Get-NetTCPConnection -State Listen -LocalPort $appPorts -ErrorAction SilentlyContinue)
if ($appListeners.Count -ne $expectedListenerCount -or @($appListeners | Where-Object { $_.LocalAddress -notin $expectedAddresses }).Count -gt 0) {
  throw 'The five application ports are not listening on both configured server addresses.'
}
foreach ($port in $appPorts) {
  $siteListeners = @($appListeners | Where-Object { $_.LocalPort -eq $port })
  if ($siteListeners.Count -ne $expectedAddresses.Count) {
    throw "Application port $port does not have both expected listeners."
  }
}
$appOwners = @($appListeners | Select-Object -ExpandProperty OwningProcess -Unique)
if ($appOwners.Count -ne 1) {
  throw 'Application listeners do not belong to one web-server process.'
}
$appProcess = Get-CimInstance Win32_Process -Filter "ProcessId = $($appOwners[0])"
if ($appProcess.Name -ne 'node.exe' -or $appProcess.CommandLine -notmatch 'server\.js') {
  throw 'Application ports are not owned by the expected Node.js web server.'
}

$proxyListeners = @(Get-NetTCPConnection -State Listen -LocalPort $proxyPorts -ErrorAction SilentlyContinue)
if ($proxyListeners.Count -gt 0) {
  throw 'Port 80 or 443 is already occupied; refusing to replace an existing listener.'
}

foreach ($domain in $domains) {
  try {
    $ipv4 = @(Resolve-DnsName $domain -Type A -ErrorAction Stop | Where-Object { $_.Type -eq 'A' } | Select-Object -ExpandProperty IPAddress -Unique)
    $ipv6 = @(Resolve-DnsName $domain -Type AAAA -ErrorAction SilentlyContinue | Where-Object { $_.Type -eq 'AAAA' })
  } catch {
    Write-Output "Caddy stays stopped: DNS lookup failed for $domain."
    return
  }
  if ($ipv4.Count -ne 1 -or $ipv4[0] -ne $expectedPublicIp -or $ipv6.Count -gt 0) {
    Write-Output "Caddy stays stopped: DNS for $domain does not match the confirmed public IPv4 setup."
    return
  }
}

& $caddyPath validate --config $caddyFile --adapter caddyfile
if ($LASTEXITCODE -ne 0) { throw 'Caddy configuration validation failed.' }

$caddyDataHome = Join-Path $privateRoot 'caddy-data'
New-Item -ItemType Directory -Path $caddyDataHome -Force | Out-Null
$caddyLogHome = Join-Path $privateRoot 'caddy-logs'
New-Item -ItemType Directory -Path $caddyLogHome -Force | Out-Null
$logStamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$stdoutLog = Join-Path $caddyLogHome "caddy-$logStamp.stdout.log"
$stderrLog = Join-Path $caddyLogHome "caddy-$logStamp.stderr.log"
$env:APPDATA = $caddyDataHome
$caddyProcess = Start-Process -FilePath $caddyPath -ArgumentList 'run --config D:\maxichen\deploy\Caddyfile --adapter caddyfile' -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput $stdoutLog -RedirectStandardError $stderrLog -PassThru

$deadline = (Get-Date).AddSeconds(15)
do {
  Start-Sleep -Milliseconds 500
  $proxyListeners = @(Get-NetTCPConnection -State Listen -LocalPort $proxyPorts -ErrorAction SilentlyContinue)
  if ($proxyListeners.Count -eq $proxyPorts.Count) { break }
  if ($caddyProcess.HasExited) { throw "Caddy exited during startup; see $stderrLog." }
} while ((Get-Date) -lt $deadline)

if ($proxyListeners.Count -ne $proxyPorts.Count) {
  throw "Caddy did not bind both public HTTPS ports; see $stderrLog."
}
