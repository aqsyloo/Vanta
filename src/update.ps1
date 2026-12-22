$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
$r=Invoke-RestMethod -Uri 'https://api.github.com/repos/aqsyloo/Vanta/releases/latest' -TimeoutSec 12
if($r.draft -or $r.prerelease -or $r.tag_name -notmatch '^v(\d+\.\d+\.\d+)$'){throw 'Invalid release'}
if([version]$Matches[1] -le [version]'0.3.0'){Write-Output 'current';exit}
$a=$r.assets|Where-Object name -eq 'Vanta-Setup-x64.exe'|Select-Object -First 1
$url="https://github.com/aqsyloo/Vanta/releases/download/$($r.tag_name)/Vanta-Setup-x64.exe"
if($a.browser_download_url -cne $url -or $a.digest -notmatch '^sha256:[a-f0-9]{64}$'){throw 'Invalid asset'}
$f=Join-Path $env:TEMP ("Vanta-"+[guid]::NewGuid()+".exe")
Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $f -TimeoutSec 90
if(('sha256:'+(Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash) -ne $a.digest){throw 'Digest mismatch'}
Start-Process -FilePath $f -WindowStyle Normal
Write-Output 'setup'
