$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
$base='https://github.com/aqsyloo/Vanta/releases/download/'
$api='https://api.github.com/repos/aqsyloo/Vanta/releases?per_page=30'
$name='Vanta-Setup-x64.exe'
$beta=$env:VANTA_CHANNEL -ceq 'beta'
$pattern='^v\d{1,5}\.\d{1,5}\.\d{1,5}$'
try {
 $feed=Invoke-RestMethod -Uri $api -TimeoutSec 12 -Headers @{'User-Agent'='VANTA-Update'}
} catch {
 if([int]$_.Exception.Response.StatusCode -notin 403,429){throw}
 # GitHub Pages serves a copy of the stable release metadata for rate-limited networks.
 $feed=Invoke-RestMethod -Uri 'https://aqsyloo.github.io/Vanta/windows-update.json' -TimeoutSec 10 -Headers @{'User-Agent'='VANTA-Update'}
 if($feed.prerelease -ne $false -or $feed.draft -ne $false -or $feed.tag_name -cnotmatch $pattern){throw 'Invalid mirror metadata'}
}
$candidates=$feed |
 ForEach-Object {$_} |
 Where-Object {
  $_.draft -eq $false -and $_.assets.name -ccontains $name -and
   (($_.prerelease -eq $false -and $_.tag_name -cmatch $pattern) -or
   ($beta -and $_.prerelease -eq $true -and $_.tag_name -cmatch '^v\d{1,5}\.\d{1,5}\.\d{1,5}-(rc|beta)\.[1-9]\d{0,3}$'))
 } |
 Sort-Object -Property { [version](($_.tag_name.Substring(1) -split '-')[0]) },{ if(!$_.prerelease){2}elseif($_.tag_name.Contains('-rc.')){1}else{0} },{ [int]($_.tag_name.Split('.')[-1]) } -Descending
$release=$candidates | Select-Object -First 1
if(!$release){throw 'No Windows build'}
$stable=$candidates | Where-Object {!$_.prerelease} | Select-Object -First 1
$tag=$release.tag_name
$asset=@($release.assets|Where-Object {$_.name -ceq $name})
$url=$base+$tag+'/'+$name
if($asset.Count -ne 1 -or $asset[0].browser_download_url -cne $url){throw 'Unexpected Windows asset'}
if($env:VANTA_CHECK_ONLY -eq 'yes'){
 $notes=[string]$release.body
 $notes=($notes -split '\[Telegram\]')[0].Trim()
 $line=$tag+'|'+$stable.tag_name
 if($notes){
  $notes=$notes.Substring(0,[Math]::Min(1600,$notes.Length))
  $line+='|'+[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($notes))
 }
 Write-Output $line
 exit
}
$installed='3.1.0-light.1'
function Get-VantaChannelRank([string]$version) {
 if($version -cmatch '-(rc|beta|light)\.(\d+)$') {
  if($Matches[1] -ceq 'rc'){return (10000+[int]$Matches[2])}
  return [int]$Matches[2]
 }
 return 20000
}
$offered=$tag.Substring(1)
$next=[version](($offered -split '-')[0])
$current=[version](($installed -split '-')[0])
if($next -lt $current -or ($next -eq $current -and (Get-VantaChannelRank $offered) -le (Get-VantaChannelRank $installed))){Write-Output 'current';exit}
if($env:VANTA_TAG -cne $tag){throw 'Release changed. Check again.'}
$asset=$asset[0]
if($asset.state -ne 'uploaded' -or $asset.digest -cnotmatch '^sha256:[a-f0-9]{64}$' -or
   $asset.size -lt 1 -or $asset.size -gt 268435456){throw 'Invalid asset metadata'}
$id=[guid]::NewGuid().ToString('N')
$file=Join-Path ([System.IO.Path]::GetTempPath()) ("Vanta-"+$id+".exe")
try {
 $request=[Net.WebRequest]::Create($url)
 $request.Timeout=15000
 $request.ReadWriteTimeout=30000
 $request.UserAgent='VANTA-Update'
 $response=$request.GetResponse()
 try {
  if($response.ResponseUri.Scheme -ne 'https'){throw 'Invalid redirect'}
  $stream=$response.GetResponseStream()
  $output=[IO.File]::Open($file,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
  try {
   $buffer=New-Object byte[] 65536
   $clock=[Diagnostics.Stopwatch]::StartNew()
   $report=-180
   $got=0
   while(($n=$stream.Read($buffer,0,$buffer.Length)) -gt 0){
    $got+=$n
    if($got -gt $asset.size -or $clock.ElapsedMilliseconds -gt 120000){throw 'Download limit'}
    $output.Write($buffer,0,$n)
    $elapsed=$clock.ElapsedMilliseconds
    if($elapsed-$report -ge 180 -or $got -eq $asset.size){
     $report=$elapsed
     Write-Output ("progress|"+$got+"|"+$asset.size+"|"+$elapsed)
    }
   }
  } finally {$output.Dispose()}
 } finally {$response.Dispose()}
 if((Get-Item -LiteralPath $file).Length -ne $asset.size){throw 'Incomplete download'}
 if(('sha256:'+(Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash) -ne $asset.digest){throw 'Digest mismatch'}
 Write-Output ($id+'|'+$asset.digest.Substring(7))
} catch {
 if(Test-Path -LiteralPath $file){Remove-Item -LiteralPath $file -ErrorAction SilentlyContinue}
 throw
}
