# Windows PowerShell 5.1. No real network, executable payload or install.
$ErrorActionPreference='Stop'
$root=Join-Path ([IO.Path]::GetTempPath()) ('mirage-test-'+[guid]::NewGuid().ToString('N'))
$null=New-Item -ItemType Directory -Path $root
$oldTemp=$env:TEMP
$oldTmp=$env:TMP
$oldTag=$env:VANTA_TAG
$oldMode=$env:VANTA_CHECK_ONLY
$oldChannel=$env:VANTA_CHANNEL
$env:VANTA_CHANNEL='stable'
$source=Get-Content -Raw -LiteralPath "$PSScriptRoot/src/update.ps1"
$program=[scriptblock]::Create($source.Replace('exit','return').Replace('[Net.WebRequest]::Create($url)','(New-ResponseFixture $url)'))
$fixture=@{requests=0;offline=$false;releases=@()}
$hash="ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"

function New-TestRelease($version) {
 $file="Vanta-Setup-x64.exe"
 [pscustomobject]@{draft=$false;prerelease=$false;tag_name=$version;assets=@(
   [pscustomobject]@{name=$file;size=3;state="uploaded";digest="sha256:$hash";
    browser_download_url="https://github.com/aqsyloo/Vanta/releases/download/$version/$file"}
 )}
}
function Invoke-RestMethod($Uri,$TimeoutSec,$Headers){
 if ($Uri -ceq 'https://aqsyloo.github.io/Vanta/windows-update.json'){
  if(!$fixture.limited){throw 'Unexpected fallback'}
  return $fixture.fallback
 }
 if ($fixture.limited){
   $errorObject=[Exception]::new('Rate limit')
   Add-Member -InputObject $errorObject -MemberType NoteProperty -Name Response -Value @{StatusCode=403}
   throw $errorObject
 }
 if ($Uri -cne 'https://api.github.com/repos/aqsyloo/Vanta/releases?per_page=30'){throw 'API URL'}
 if ($fixture.offline){throw 'Offline'}
 return ,$fixture.releases
}
function New-ResponseFixture($Uri){
 $fixture.requests++
 if ($Uri -cne $next.assets[0].browser_download_url){throw 'Unexpected request'}
 $r=[pscustomobject]@{Timeout=0; ReadWriteTimeout=0; UserAgent=''; ResponseUri=[uri]$Uri}
 Add-Member -InputObject $r -MemberType ScriptMethod -Name GetResponse -Value {return $this}
 Add-Member -InputObject $r -MemberType ScriptMethod -Name GetResponseStream -Value {return [IO.MemoryStream]::new([Text.Encoding]::ASCII.GetBytes('abc'))}
 Add-Member -InputObject $r -MemberType ScriptMethod -Name Dispose -Value {}
 return $r
}
function Test-Rejection([string]$reason){
 $caught=$null
 try { & $program | Out-Null } catch { $caught=$_.Exception.Message }
 if(!$caught -or !$caught.Contains($reason)){throw "Expected '$reason', got '$caught'"}
 if(Get-ChildItem -LiteralPath $root){throw "Unexpected file after $reason"}
}
try {
 $env:TEMP=$root
 $env:TMP=$root
 $next=New-TestRelease 'v98.13.4'
 $mobile=New-TestRelease 'v99.1.0'
 $mobile.assets[0].name='mobile.apk'
 $draft=New-TestRelease 'v99.2.0'
 $draft.draft=$true
 $preview=New-TestRelease 'v99.3.0'
 $preview.prerelease=$true
 $fixture.releases=@($draft,$preview,$mobile,(New-TestRelease 'v98.8.9'),$next,(New-TestRelease 'v98.13.5-rc.2'))
 $env:VANTA_CHECK_ONLY='yes'
 if ((& $program) -cne 'v98.13.4|v98.13.4'){throw 'Release selection'}
 $env:VANTA_CHANNEL='beta'
 $rc=New-TestRelease 'v98.13.5-rc.2'
 $rc.prerelease=$true
 $fixture.releases+=$rc
 if ((& $program) -cne 'v98.13.5-rc.2|v98.13.4'){throw 'RC selection'}
 $env:VANTA_CHANNEL='stable'
 $fixture.limited=$true
 $fixture.fallback=$next
 if ((& $program) -cne 'v98.13.4|v98.13.4'){throw 'Stable mirror'}
 $fixture.fallback=$rc
 Test-Rejection 'Invalid mirror metadata'
 $fixture.limited=$false
 $fixture.offline=$true
 Test-Rejection 'Offline'
 $fixture.offline=$false
 $env:VANTA_CHECK_ONLY='no'
 $env:VANTA_TAG='v98.8.9'
 Test-Rejection 'Release changed'
 $env:VANTA_TAG=$next.tag_name
 $next.assets[0].browser_download_url+='?changed'
 Test-Rejection 'Unexpected Windows asset'
 $next.assets[0].browser_download_url=(New-TestRelease $next.tag_name).assets[0].browser_download_url
 $next.assets[0].digest=$null
 Test-Rejection 'Invalid asset metadata'
 if ($fixture.requests){throw 'A download started before validation'}
 $next.assets[0].digest='sha256:'+('0'*64)
 Test-Rejection 'Digest mismatch'
 $next.assets[0].digest="sha256:$hash"
 $next.assets[0].size=4
 Test-Rejection 'Incomplete download'
 $next.assets[0].size=3
 $live=@(& $program)
 if ($live[0] -notmatch '^progress\|3\|3\|\d+$'){throw 'No progress'}
 $reply=$live[-1]
 if ($reply -cnotmatch ('^([a-f0-9]{32})\|'+$hash+'$')){throw 'Wrong reply'}
 $verified=Join-Path $root ("Vanta-"+$Matches[1]+".exe")
 if(!(Test-Path -LiteralPath $verified)){throw 'Missing verified package'}
 Remove-Item -LiteralPath $verified
 $fixture.releases=@((New-TestRelease 'v0.0.1'))
 if ((& $program) -cne 'current' -or $fixture.requests -ne 3){throw 'Downgrade'}
 "Stable and preview selection, rate limit, offline, release race, URL, metadata, hash, length, success, downgrade OK"
} finally {
 $env:TEMP=$oldTemp
 $env:TMP=$oldTmp
 $env:VANTA_TAG=$oldTag
 $env:VANTA_CHECK_ONLY=$oldMode
 if (!(Get-ChildItem -LiteralPath $root)){Remove-Item -LiteralPath $root}
}
