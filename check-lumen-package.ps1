# Run in the Windows checkout with a packaged stable build. Never touches an actual profile.
param([string]$Installer)
$ErrorActionPreference="Stop"
$asm=[Reflection.Assembly]::Load([IO.File]::ReadAllBytes((Resolve-Path -LiteralPath $Installer)))
$type=$asm.GetTypes() | Where-Object Name -eq Setup
$copy=$type.GetMethod('CopyPreviewLibrary',[Reflection.BindingFlags]'Static,NonPublic')
$base=Join-Path $PSScriptRoot ("qa-stable-move-"+[guid]::NewGuid().ToString('N'))
$source=Join-Path $base 'Preview'
$target=Join-Path $base 'Stable'
$backup=Join-Path $base 'backup'
New-Item -ItemType Directory -Path $source,$target | Out-Null
$payload=Join-Path $source 'library.json'
Set-Content -LiteralPath $payload -Value '{"seenBuild":"1.16.0","stars":[{"url":"https://example.org/"}]}'
Set-Content -LiteralPath (Join-Path $source 'vault.bin') -Value 'test-only'
$initial=(Get-FileHash $payload).Hash
$copy.Invoke($null,[string[]]@($source,$target,$backup))
if((Get-ChildItem -LiteralPath $target).Count -ne 1){throw 'Unexpected file copied'}
if((Get-FileHash $payload).Hash -ne $initial){throw 'Source changed'}
$copied=Join-Path $target 'library.json'
$restore=Get-ChildItem -LiteralPath $backup -File -Recurse
if($restore.Count -ne 1 -or (Get-FileHash $restore.FullName).Hash -ne $initial -or (Get-FileHash $copied).Hash -ne $initial){throw 'Incorrect backup'}
Set-Content -LiteralPath $copied -Value '{"rc":"keep"}'
$rejected=$false
try{$copy.Invoke($null,[string[]]@($source,$target,$backup))}catch{$rejected=$_.Exception.GetBaseException() -is [IO.IOException]}
if(!$rejected -or (Get-Content $copied) -ne '{"rc":"keep"}'){throw 'Stable overwrite'}
Write-Output 'Isolated RC import, backup, vault exclusion and existing-profile protection passed'
# Check the actual release ordering code without invoking the network or staging an upgrade.
$script=Get-Content -LiteralPath (Join-Path $PSScriptRoot 'src/update.ps1') -Raw
$first=$script.IndexOf('$installed=')
$last=$script.IndexOf('if($env:VANTA_TAG')
if($first -lt 0 -or $last -le $first){throw 'Missing version check'}
$gate=[scriptblock]::Create('param($tag)'+[Environment]::NewLine+$script.Substring($first,$last-$first).Replace('exit}','return}')+[Environment]::NewLine+"'offered'")
foreach($tag in 'v1.16.0','v2.0.0-beta.3','v2.0.0-rc.1','v2.0.0-rc.2','v2.0.0'){if((& $gate $tag) -ne 'current'){throw $tag}}
foreach($tag in 'v2.0.1','v2.1.0'){if((& $gate $tag) -ne 'offered'){throw $tag}}
Write-Output 'Update order passed'
