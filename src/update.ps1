$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
$base='https://github.com/aqsyloo/Vanta/releases/download/'
$api='https://api.github.com/repos/aqsyloo/Vanta/releases?per_page=30'
$name='Vanta-Setup-x64.exe'
$release=Invoke-RestMethod -Uri $api -TimeoutSec 12 -Headers @{'User-Agent'='VANTA-Update'} |
 ForEach-Object {$_} |
 Where-Object {
  $_.draft -eq $false -and $_.prerelease -eq $false -and
  $_.tag_name -cmatch '^v\d{1,5}\.\d{1,5}\.\d{1,5}$' -and
  $_.assets.name -ccontains $name
 } |
 Sort-Object -Property {[version]$_.tag_name.Substring(1)} -Descending |
 Select-Object -First 1
if(!$release){throw 'No stable Windows build'}
$tag=$release.tag_name
$asset=@($release.assets|Where-Object {$_.name -ceq $name})
$url=$base+$tag+'/'+$name
if($asset.Count -ne 1 -or $asset[0].browser_download_url -cne $url){throw 'Unexpected Windows asset'}
if($env:VANTA_CHECK_ONLY -eq 'yes'){Write-Output ($tag+'|'+$tag);exit}
if([version]$tag.Substring(1) -le [version]'1.14.0'){Write-Output 'current';exit}
if($env:VANTA_TAG -cne $tag){throw 'Release changed. Check again.'}
$asset=$asset[0]
if($asset.state -ne 'uploaded' -or $asset.digest -cnotmatch '^sha256:[a-f0-9]{64}$' -or
   $asset.size -lt 1 -or $asset.size -gt 268435456){throw 'Invalid asset metadata'}
$id=[guid]::NewGuid().ToString('N')
$file=Join-Path ([System.IO.Path]::GetTempPath()) ("Vanta-"+$id+".exe")
try {
 Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $file -TimeoutSec 120
 if((Get-Item -LiteralPath $file).Length -ne $asset.size){throw 'Incomplete download'}
 if(('sha256:'+(Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash) -ne $asset.digest){throw 'Digest mismatch'}
 Write-Output ($id+'|'+$asset.digest.Substring(7))
} catch {
 if(Test-Path -LiteralPath $file){Remove-Item -LiteralPath $file -ErrorAction SilentlyContinue}
 throw
}
