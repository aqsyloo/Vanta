# Repackage an unsigned device build with only the browser target.
param([Parameter(Mandatory)][string]$Source,[Parameter(Mandatory)][string]$Destination)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$sourcePath=(Resolve-Path -LiteralPath $Source).Path
$outPath=$ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Destination)
if(Test-Path -LiteralPath $outPath){throw 'Use a new IPA output name.'}
$archive=[IO.Compression.ZipFile]::OpenRead($sourcePath)
try{
 $paths=$archive.Entries.FullName
 foreach($entry in 'Payload/Vanta.app/Vanta','Payload/Vanta.app/Info.plist','Payload/Vanta.app/PlugIns/VantaSearch.appex/VantaSearch'){
   if($entry -notin $paths){throw "Missing $entry"}
 }
 if($paths -match '(_CodeSignature/|embedded.mobileprovision)'){throw 'Use the unsigned CI artifact only.'}
 $app=$archive.GetEntry("Payload/Vanta.app/Vanta")
 $mode=$app.ExternalAttributes
 $bytes=$app.Open()
 try{$hash=(Get-FileHash -InputStream $bytes).Hash}finally{$bytes.Dispose()}
}finally{$archive.Dispose()}
$tempZip=$outPath+".zip"
if(Test-Path -LiteralPath $tempZip){throw 'Temporary archive already exists'}
# Keep the Unix origin and executable attributes. A ZipArchive update on Windows changes the origin.
& tar.exe -a -cf $tempZip --exclude "Payload/Vanta.app/PlugIns*" --exclude "__MACOSX*" ("@"+$sourcePath)
if($LASTEXITCODE){throw 'Repackaging failed'}
if(!(& tar.exe -tvf $tempZip|Select-String '^-rwxr-xr-x .*Payload/Vanta.app/Vanta$')){throw 'Missing executable mode'}
Move-Item -LiteralPath $tempZip -Destination $outPath
$archive=[IO.Compression.ZipFile]::OpenRead($outPath)
try{
 if($archive.Entries.FullName -match '(\.appex|PlugIns/|^__MACOSX)'){throw 'Extra bundle found'}
 $app=$archive.GetEntry("Payload/Vanta.app/Vanta")
 $bytes=$app.Open()
 try{if(($mode -shr 16) -ne ($app.ExternalAttributes -shr 16) -or $hash -ne (Get-FileHash -InputStream $bytes).Hash){throw 'App executable changed'}}finally{$bytes.Dispose()}
 foreach($entry in $archive.Entries){$stream=$entry.Open();try{$stream.CopyTo([IO.Stream]::Null)}finally{$stream.Dispose()}}
 Write-Output "Verified $($archive.Entries.Count) entries, no extensions. Sign the app before use."
}finally{$archive.Dispose()}
Get-FileHash -LiteralPath $outPath | Select-Object -ExpandProperty Hash
