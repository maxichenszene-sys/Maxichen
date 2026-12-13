$ErrorActionPreference = 'Stop'

$root = 'D:\maxichen'
$privateRoot = 'D:\maxichen-private'
$caddyStarter = Join-Path $root 'deploy\start-caddy.ps1'
$authFile = Join-Path $privateRoot 'web-auth.json'
$bcryptModule = Join-Path $privateRoot 'web-auth-runtime\node_modules\bcrypt\bcrypt.js'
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
if (-not (Test-Path $authFile) -or -not (Test-Path $bcryptModule)) {
  throw 'Private web-authentication files are missing; refusing to start.'
}

$occupied = @(Get-NetTCPConnection -State Listen -LocalPort $appPorts -ErrorAction SilentlyContinue)
if ($occupied.Count -gt 0) {
  $ports = ($occupied | Select-Object -ExpandProperty LocalPort -Unique) -join ', '
  throw "Ports already in use ($ports); refusing to replace an existing listener."
}

$nodePath = (Get-Command node.exe -ErrorAction Stop).Source
$env:MAXICHEN_WEB_AUTH_FILE = $authFile
$env:MAXICHEN_BCRYPT_MODULE = $bcryptModule
$nodeProcess = Start-Process -FilePath $nodePath -ArgumentList 'D:\maxichen\server.js' -WorkingDirectory $root -WindowStyle Hidden -PassThru

$deadline = (Get-Date).AddSeconds(15)
do {
  Start-Sleep -Milliseconds 500
  $webListeners = @(Get-NetTCPConnection -State Listen -LocalPort $appPorts -ErrorAction SilentlyContinue)
  if ($webListeners.Count -eq $expectedListenerCount) { break }
  if ($nodeProcess.HasExited) { throw 'Webserver exited during startup.' }
} while ((Get-Date) -lt $deadline)

if ($webListeners.Count -ne $expectedListenerCount) {
  throw 'Webserver did not bind all five ports on loopback and the server LAN address.'
}
foreach ($port in $appPorts) {
  $siteListeners = @($webListeners | Where-Object { $_.LocalPort -eq $port })
  if ($siteListeners.Count -ne $expectedAddresses.Count -or @($siteListeners | Where-Object { $_.LocalAddress -notin $expectedAddresses }).Count -gt 0) {
    throw "Webserver did not bind port $port to both configured addresses."
  }
}

if (-not (Test-Path $caddyStarter)) { throw 'Caddy startup script is missing.' }
& $caddyStarter

