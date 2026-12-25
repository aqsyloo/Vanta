$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
$r=Invoke-RestMethod -Uri 'https://api.github.com/repos/aqsyloo/Vanta/releases' -TimeoutSec 12|ForEach-Object {$_}|Where-Object {!$_.draft -and ($_.assets.name -contains 'Vanta-Setup-x64.exe') -and !$_.prerelease}|Select-Object -First 1
if(!$r){Write-Output 'current';exit}
if($r.draft -or $r.prerelease -or $r.tag_name -notmatch '^v(\d+\.\d+\.\d+)$'){throw 'Invalid release'}
if([version]$Matches[1] -le [version]'1.13.1'){Write-Output 'current';exit}
$a=$r.assets|Where-Object name -eq 'Vanta-Setup-x64.exe'|Select-Object -First 1
$url="https://github.com/aqsyloo/Vanta/releases/download/$($r.tag_name)/Vanta-Setup-x64.exe"
if($a.browser_download_url -cne $url -or $a.digest -notmatch '^sha256:[a-f0-9]{64}$'){throw 'Invalid asset'}
$f=Join-Path $env:TEMP ("Vanta-"+[guid]::NewGuid()+".exe")
try { Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $f -TimeoutSec 90
if((Get-Item -LiteralPath $f).Length -ne $a.size){throw 'Incomplete download'}
if(('sha256:'+(Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash) -ne $a.digest){throw 'Digest mismatch'}
 } catch { if(Test-Path -LiteralPath $f){Remove-Item -LiteralPath $f -ErrorAction SilentlyContinue};throw }
if($env:VANTA_UPDATE_PID -match '^\d+$'){
 Start-Process -FilePath $f -WindowStyle Hidden -ArgumentList '/afterexit',$env:VANTA_UPDATE_PID
 Write-Output 'staged';exit
}
Start-Process -FilePath $f -WindowStyle Normal
Write-Output 'setup'
