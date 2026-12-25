using System;
using System.IO;
using System.Reflection;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using Microsoft.Win32;
[assembly:AssemblyVersion("2.0.0.0")]
[assembly:AssemblyProduct("VANTA")]
[assembly:AssemblyInformationalVersion("2.0.0")]
partial class Setup:Form {
 static string local=Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
 static string dir=Path.Combine(local,"Programs","VANTA");
 static string exe=Path.Combine(dir,"vanta.exe");
 static string menu=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs),"VANTA.lnk");
 static string key=@"Software\Microsoft\Windows\CurrentVersion\Uninstall\VantaBrowser";
 static bool ru=System.Globalization.CultureInfo.CurrentUICulture.TwoLetterISOLanguageName=="ru";
 static string T(string a,string b){return ru?a:b;}
 static string desktop=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),"VANTA.lnk");
 static string caps=@"Software\VANTA\Capabilities",cls=@"Software\Classes\VANTA.URL",reg=@"Software\RegisteredApplications";
 const string product="VANTA";
 static bool makeDesktop=false,makeMenu=true,bringLibrary=false;
 static string PreviewFolder(){return Path.Combine(local,"VantaBrowser-LumenRC");}
 static bool FirstImport(){
 return File.Exists(Path.Combine(PreviewFolder(),"library.json")) && !File.Exists(Path.Combine(Profile(),"library.json"));
 }
 // A deliberate, one-time copy. No browser cache, cookies or password vault.
 internal static void CopyPreviewLibrary(string source,string destination,string backupRoot){
 string oldFile=Path.Combine(source,"library.json"),newFile=Path.Combine(destination,"library.json");
 if(File.Exists(newFile))throw new IOException(T("В VANTA уже есть данные. Перенос отменён.","VANTA already has a library. Import cancelled."));
 Directory.CreateDirectory(backupRoot);
 foreach(var path in new[]{source,oldFile,destination,backupRoot})
 if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0)throw new IOException(T("Ссылка на папку не поддерживается.","Redirected folders are not supported."));
 var backup=Directory.CreateDirectory(Path.Combine(backupRoot,"LumenRC-"+Guid.NewGuid().ToString("N")));
 var copy=Path.Combine(backup.FullName,"library.json");
 var temp=newFile+"."+Guid.NewGuid().ToString("N")+".tmp";
 using(var input=new FileStream(oldFile,FileMode.Open,FileAccess.Read,FileShare.Read)){
  if(input.Length<2)throw new IOException(T("Пустая библиотека.","Empty library."));
  using(var output=new FileStream(copy,FileMode.CreateNew,FileAccess.Write,FileShare.None)){input.CopyTo(output);output.Flush(true);}
 }
 try{File.Copy(copy,temp,false);File.Move(temp,newFile);}
 finally{if(File.Exists(temp))File.Delete(temp);}
 }
 bool busy,done;
 int percent;
 double shown,phase;
 Timer pulse=new Timer{Interval=16};
 Button defaults;
 Point drag;
 readonly ToolTip hint=new ToolTip{AutoPopDelay=10000};
 static readonly string[] styles={"Diamond","Crystal","Frost","Obsidian"};
 static int chosen;
 Button install,language,browse,quit,style;
 CheckBox start,desk,migration;
 static string Profile(){return Path.Combine(local,"VantaBrowser");}
 static void CopyData(string source,string target){
 foreach(var name in new[]{"library.json","recovery.json","vault.bin","language.txt"}){
 var from=Path.Combine(source,name);
 if(File.Exists(from)&&(File.GetAttributes(from)&FileAttributes.ReparsePoint)==0)
 File.Copy(from,Path.Combine(target,name),false);
 }
 }
 Label destination;
 static string Registered(){
 using(var k=Registry.CurrentUser.OpenSubKey(key)){
 if(k==null)return null;
 var path=k.GetValue("InstallLocation") as string;
 if(!String.IsNullOrEmpty(path))return path;
 // The legacy setup only registered DisplayIcon and used a fixed path.
 string legacy=Path.Combine(local,"Programs","VANTA");
 return (string)k.GetValue("DisplayName")==product &&
 String.Equals(k.GetValue("DisplayIcon") as string,Path.Combine(legacy,"vanta.exe"),StringComparison.OrdinalIgnoreCase)?legacy:null;
 }
 }
 static void SetDirectory(string value){dir=Path.GetFullPath(value);exe=Path.Combine(dir,"vanta.exe");}
 void RefreshLabels(){
 migration.Visible=!done;migration.Enabled=!busy&&!done&&FirstImport();
 migration.Text=FirstImport()?T("Перенести библиотеку Lumen RC с резервной копией","Copy Lumen RC library with backup"):
 File.Exists(Path.Combine(Profile(),"library.json"))?T("Текущий профиль будет сохранён","Your existing profile will be kept"):T("Новый профиль VANTA","New VANTA profile");
 migration.Checked = FirstImport() ? migration.Checked : File.Exists(Path.Combine(Profile(),"library.json"));
 defaults.Visible=done;defaults.Text=T("Приложения по умолчанию Windows","Default apps in Windows");start.Visible=desk.Visible=!done;
 quit.AccessibleName=T("Закрыть","Close");language.AccessibleName=T("Switch to English","Переключить на русский");
 language.Text=ru?"EN":"RU";browse.Text=T("Изменить","Change");
 start.Text=T("В меню «Пуск»","Start menu");desk.Text=T("На рабочем столе","Desktop");
 destination.Text=dir;destination.AccessibleName=dir;hint.SetToolTip(destination,dir);
 install.Text=done?T("Запустить VANTA","Launch VANTA"):busy?T("Установка","Installing")+"   "+percent+"%":File.Exists(exe)?T("Обновить VANTA","Update VANTA"):T("Установить VANTA","Install VANTA");
 bool canBrowse=!done&&Registered()==null;
 browse.Visible=canBrowse;browse.Enabled=!busy;destination.Width=canBrowse?372:491;
 style.Enabled=!busy&&!done&&!migration.Checked;
 style.Text=styles[chosen]+"   ›";style.AccessibleName=T("Материал при первом запуске","First launch material")+" · "+styles[chosen];
 language.Enabled=quit.Enabled=!busy;
 start.Enabled=desk.Enabled=!busy&&!done;install.Enabled=!busy;
 Invalidate();
 }
 Setup(){
 Text=product+"  /  2.0.0";Icon=Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location);
 pulse.Tick+=delegate{phase=Math.Min(1,phase+.038);shown+=(percent-shown)*(SystemInformation.IsMenuAnimationEnabled?.16:1);if(Math.Abs(shown-percent)<.15)shown=percent;Invalidate();if(phase==1&&shown==percent)pulse.Stop();};
 Shown+=delegate{if(!SystemInformation.IsMenuAnimationEnabled)phase=1;pulse.Start();};
 FormClosed+=delegate{pulse.Dispose();hint.Dispose();backdrop.Dispose();};
 backdrop=Header();AutoScaleMode=AutoScaleMode.None;ClientSize=new Size(640,609);BackColor=Ink;ForeColor=Color.White;StartPosition=FormStartPosition.CenterScreen;
 FormBorderStyle=FormBorderStyle.None;DoubleBuffered=true;Font=new Font("Segoe UI",10);
 MouseDown+=delegate(object o,MouseEventArgs e){drag=e.Location;};
 MouseMove+=delegate(object o,MouseEventArgs e){if(e.Button==MouseButtons.Left)Location=new Point(Left+e.X-drag.X,Top+e.Y-drag.Y);};
 quit=ActionButton(new Rectangle(580,14,40,40),"close",6);quit.Text="×";quit.Click+=delegate{Close();};
 style=ActionButton(new Rectangle(25,60,116,38),"material",7);
 style.Click+=delegate{chosen=(chosen+1)%styles.Length;backdrop.Dispose();backdrop=Header();RefreshLabels();};
 language=ActionButton(new Rectangle(501,14,75,40),"language",5);
 language.Click+=delegate{ru=!ru;RefreshLabels();};
 destination=new FolderLabel{Bounds=new Rectangle(91,274,383,36),BackColor=Color.FromArgb(20,22,29),UseMnemonic=false,AutoEllipsis=false,TextAlign=ContentAlignment.MiddleLeft,ForeColor=Color.Gainsboro};
 Controls.Add(destination);
 browse=ActionButton(new Rectangle(478,271,115,42),"folder",0);
 browse.Click+=delegate{using(var f=new FolderBrowserDialog{Description=T("Выберите папку для VANTA","Choose the parent folder for VANTA")})if(f.ShowDialog()==DialogResult.OK){SetDirectory(Path.Combine(f.SelectedPath,product));RefreshLabels();}};
 start=new ShortcutSwitch{TabIndex=1,Bounds=new Rectangle(36,367,279,60),Checked=Registered()==null||File.Exists(menu)};
 desk=new ShortcutSwitch{TabIndex=2,Bounds=new Rectangle(325,367,279,60),Checked=File.Exists(desktop)};
 Controls.Add(start);Controls.Add(desk);
 migration=new ShortcutSwitch{TabIndex=3,Bounds=new Rectangle(36,430,568,56)};
 Controls.Add(migration);
 migration.CheckedChanged+=delegate{RefreshLabels();};
 hint.SetToolTip(migration,T("Копия настроек, истории, сессии и закладок. Без паролей и cookies.","Copy settings, history, session and bookmarks. Password vault and cookies excluded."));
 defaults=ActionButton(new Rectangle(36,361,568,60),"defaults",4);defaults.Visible=false;
 defaults.Click+=delegate{try{Process.Start(new ProcessStartInfo("ms-settings:defaultapps"){UseShellExecute=true});}catch(Exception e){MessageBox.Show(e.Message,product);}};
 install=ActionButton(new Rectangle(36,519,568,60),"main",4);
 install.Click+=delegate{
 if(busy)return;
 if(done){try{Process.Start(exe);Close();}catch(Exception e){MessageBox.Show(e.Message,product);}return;}
 bringLibrary=migration.Enabled&&migration.Checked;
 if(bringLibrary&&MessageBox.Show(T("Закройте Lumen RC. Скопировать в VANTA настройки, закладки, историю и сохранённую сессию? Хранилище паролей и cookies останутся в Lumen RC.","Close Lumen RC. Copy settings, bookmarks, history and the saved session to VANTA? The password vault and cookies stay in Lumen RC."),product,MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return;
 makeDesktop=desk.Checked;makeMenu=start.Checked;busy=true;percent=0;RefreshLabels();
 var worker=new System.ComponentModel.BackgroundWorker{WorkerReportsProgress=true};
 worker.DoWork+=delegate{Apply(delegate(int pct){worker.ReportProgress(pct);});};
 worker.ProgressChanged+=delegate(object o,System.ComponentModel.ProgressChangedEventArgs e){percent=e.ProgressPercentage;pulse.Start();RefreshLabels();};
 worker.RunWorkerCompleted+=delegate(object o,System.ComponentModel.RunWorkerCompletedEventArgs e){
 busy=false;done=e.Error==null;percent=done?100:0;pulse.Start();RefreshLabels();worker.Dispose();install.Focus();
 if(!done)MessageBox.Show(e.Error.Message,product);};
 worker.RunWorkerAsync();};
 FormClosing+=delegate(object sender,FormClosingEventArgs e){if(busy)e.Cancel=true;};
 AcceptButton=install;CancelButton=quit;RefreshLabels();ActiveControl=install;
 }
 static void Register(){
 using(var k=Registry.CurrentUser.CreateSubKey(cls)){k.SetValue("","VANTA Web Link");k.SetValue("URL Protocol","");using(var c=k.CreateSubKey(@"shell\open\command"))c.SetValue("","\""+exe+"\" \"%1\"");using(var icon=k.CreateSubKey("DefaultIcon"))icon.SetValue("",exe+",0");}
 using(var k=Registry.CurrentUser.CreateSubKey(caps)){k.SetValue("ApplicationName",product);k.SetValue("ApplicationDescription","VANTA browser");k.SetValue("ApplicationIcon",exe+",0");using(var u=k.CreateSubKey("URLAssociations")){u.SetValue("https","VANTA.URL");u.SetValue("http","VANTA.URL");}}
 using(var k=Registry.CurrentUser.CreateSubKey(reg))k.SetValue(product,caps);
 }
 static void Shortcut(string path,bool create){
 dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
 dynamic link=shell.CreateShortcut(path);
 if(File.Exists(path)&&!String.Equals((string)link.TargetPath,exe,StringComparison.OrdinalIgnoreCase))return;
 if(!create){File.Delete(path);return;}
 link.TargetPath=exe;link.WorkingDirectory=dir;link.Save();
 }
 static void Apply(Action<int> progress=null){
 foreach(var reserved in new[]{Profile(),Path.Combine(local,"VantaBrowser-LumenBeta"),Path.Combine(local,"Programs","VANTA Lumen Beta"),Path.Combine(local,"VantaBrowser-LumenRC-Safe"),Path.Combine(local,"VantaBrowser-LumenRC-Profile-1"),Path.Combine(local,"VantaBrowser-LumenRC-Profile-2"),Path.Combine(local,"VantaBrowser-LumenRC-Profile-3"),Path.Combine(local,"VantaBrowser-LumenRC"),Path.Combine(local,"VantaBackups"),Path.Combine(local,"Programs","VANTA Lumen RC"),Path.Combine(local,"VantaBrowser-Profile-1"),Path.Combine(local,"VantaBackups-Profile-1"),Path.Combine(local,"VantaBrowser-Profile-2"),Path.Combine(local,"VantaBackups-Profile-2"),Path.Combine(local,"VantaBrowser-Profile-3"),Path.Combine(local,"VantaBackups-Profile-3"),Path.Combine(local,"VantaVelocityBeta"),Path.Combine(local,"VantaVelocityRC"),Path.Combine(local,"VantaBrowser-Safe"),Path.Combine(local,"VantaBackups-LumenRC")}){
 if((dir+"\\").StartsWith(reserved+"\\",StringComparison.OrdinalIgnoreCase))throw new IOException(T("Выберите другую папку.","Select another location."));
 }
 Directory.CreateDirectory(dir);
 var app=Assembly.GetExecutingAssembly();
 string helper=Path.Combine(dir,"Setup.exe");
 bool upgrade=String.Equals(Registered(),dir,StringComparison.OrdinalIgnoreCase);
 var names=new[]{"vanta.exe","WebView2Loader.dll","Setup.exe","THIRD-PARTY-NOTICES.txt","PRIVACY.md"};
 var files=new string[names.Length];var staged=new string[names.Length];var backups=new string[names.Length];
 int written=0;bool success=false;
 try{
 for(int i=0;i<names.Length;i++){
 var path=files[i]=Path.Combine(dir,names[i]);
 if(File.Exists(path)){
 if(!upgrade)throw new IOException(T("Выберите пустую папку.","Choose an empty installation folder."));
 using(var check=File.Open(path,FileMode.Open,FileAccess.ReadWrite,FileShare.None)){}
 }
 var tmp=staged[i]=path+"."+Guid.NewGuid()+".tmp";
 using(var src=i==2?File.OpenRead(app.Location):app.GetManifestResourceStream(names[i]))
 using(var output=new FileStream(tmp,FileMode.CreateNew)){
 if(src==null||src.Length==0)throw new InvalidDataException(names[i]);
 src.CopyTo(output);output.Flush(true);
 if(output.Length!=src.Length)throw new IOException(names[i]);
 }
 if(progress!=null)progress(10*(i+1));
 }
 if(upgrade||File.Exists(Path.Combine(Profile(),"library.json"))){
 var backup=Directory.CreateDirectory(Path.Combine(local,"VantaBackups",DateTime.UtcNow.ToString("yyyyMMdd-HHmmss")+"-"+Guid.NewGuid().ToString("N").Substring(0,8)));
 CopyData(Profile(),backup.FullName);
 if(upgrade)foreach(string path in files)if(File.Exists(path))File.Copy(path,Path.Combine(backup.FullName,Path.GetFileName(path)));
 }
 for(int i=0;i<names.Length;i++){
 if(File.Exists(files[i]))File.Replace(staged[i],files[i],backups[i]=staged[i]+".bak");
 else File.Move(staged[i],files[i]);
 written++;
 if(progress!=null)progress(55+i*8);
 }
 var profile=Directory.CreateDirectory(Path.Combine(local,"VantaBrowser"));
 var lang=Path.Combine(profile.FullName,"language.txt");
 if(!File.Exists(lang))File.WriteAllText(lang,ru?"ru":"en");
 if(!File.Exists(Path.Combine(profile.FullName,"library.json")))
 File.WriteAllText(Path.Combine(profile.FullName,"finish.txt"),styles[chosen]);
 Shortcut(menu,makeMenu);Shortcut(desktop,makeDesktop);Register();
 using(var k=Registry.CurrentUser.CreateSubKey(key)){
 k.SetValue("DisplayName",product);k.SetValue("DisplayVersion","2.0.0");k.SetValue("DisplayIcon",exe);
 k.SetValue("InstallLocation",dir);k.SetValue("UninstallString","\""+helper+"\" /remove");}
 if(bringLibrary)CopyPreviewLibrary(PreviewFolder(),profile.FullName,Path.Combine(local,"VantaBackups"));
 success=true;
 if(progress!=null)progress(100);
 }finally{
 if(!success)for(int i=written-1;i>=0;i--){
 if(File.Exists(backups[i]))File.Replace(backups[i],files[i],null);
 else File.Delete(files[i]);
 }
 foreach(var tmp in staged)if(File.Exists(tmp))File.Delete(tmp);
 if(success)foreach(var backup in backups)if(File.Exists(backup))File.Delete(backup);
 }
 }
 static void RemoveRegistrationAndFiles(){
 if(!String.Equals(Registered(),dir,StringComparison.OrdinalIgnoreCase))throw new IOException(product);
 foreach(var doc in new[]{"THIRD-PARTY-NOTICES.txt","PRIVACY.md"})File.Delete(Path.Combine(dir,doc));
 File.Delete(exe);File.Delete(Path.Combine(dir,"WebView2Loader.dll"));Shortcut(menu,false);Shortcut(desktop,false);
 Registry.CurrentUser.DeleteSubKeyTree(key,false);Registry.CurrentUser.DeleteSubKeyTree(caps,false);Registry.CurrentUser.DeleteSubKeyTree(cls,false);
 using(var k=Registry.CurrentUser.CreateSubKey(reg))k.DeleteValue(product,false);
 }
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
 static extern bool QueryFullProcessImageName(IntPtr process,uint flags,System.Text.StringBuilder path,ref int length);
 [STAThread]static void Main(string[] args){
 Application.EnableVisualStyles();
 string installed=Registered();
 if(installed!=null)SetDirectory(installed);
 if((args.Length==2||(args.Length==3&&args[2]=="/restart"))&&args[0]=="/afterexit"){
 int pid;if(installed==null||!Int32.TryParse(args[1],out pid)||pid<=0||!File.Exists(exe))return;
 try{
 Process old=null;
 try{old=Process.GetProcessById(pid);}catch(ArgumentException){}
 if(old!=null)using(old){
 // Keep a handle while waiting. GetProcessById alone does not retain one
 // for ExitCode on .NET Framework after an externally started process exits.
 IntPtr handle;
 try{handle=old.Handle;}catch(InvalidOperationException){handle=IntPtr.Zero;}
 if(handle!=IntPtr.Zero){
 if(!old.HasExited){
 int size=32768;
 var image=new System.Text.StringBuilder(size);
 if(QueryFullProcessImageName(handle,0,image,ref size)){
 if(!String.Equals(image.ToString(),exe,StringComparison.OrdinalIgnoreCase))return;
 }else if(!old.HasExited)return;
 }
 old.WaitForExit();
 if(old.ExitCode!=0)return;
 }
 }
 makeMenu=File.Exists(menu);makeDesktop=File.Exists(desktop);Apply();
 if(args.Length==3)Process.Start(new ProcessStartInfo(exe){UseShellExecute=false,WorkingDirectory=dir});
 }catch(Exception e){MessageBox.Show(e.Message,product);}
 return;}
 if(args.Length>0&&args[0]=="/remove"){
 var helper=Path.Combine(dir,"Setup.exe");
 if(!String.Equals(helper,Application.ExecutablePath,StringComparison.OrdinalIgnoreCase)||installed==null)return;
 if(MessageBox.Show(T("Удалить VANTA?","Uninstall VANTA?"),product,MessageBoxButtons.YesNo)!=DialogResult.Yes)return;
 var erase=MessageBox.Show(T("Также переместить профиль в корзину? Выберите «Нет», чтобы сохранить данные.","Also move the profile to the Recycle Bin? Choose No to keep your data."),product,MessageBoxButtons.YesNoCancel,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2);
 if(erase==DialogResult.Cancel)return;
 try{RemoveRegistrationAndFiles();
 if(erase==DialogResult.Yes){
 var profile=Path.Combine(local,"VantaBrowser");
 if(Directory.Exists(profile)&&(File.GetAttributes(profile)&FileAttributes.ReparsePoint)==0){
 try{Microsoft.VisualBasic.FileIO.FileSystem.DeleteDirectory(profile,Microsoft.VisualBasic.FileIO.UIOption.AllDialogs,Microsoft.VisualBasic.FileIO.RecycleOption.SendToRecycleBin);}catch(Exception e){MessageBox.Show(e.Message,product);}
 }}
 var cmd=new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,"WindowsPowerShell","v1.0","powershell.exe"),"-NoProfile -Command \"Start-Sleep -Seconds 2; Remove-Item -LiteralPath $env:VANTA_SETUP_HELPER\"");
 cmd.UseShellExecute=false;cmd.CreateNoWindow=true;cmd.EnvironmentVariables["VANTA_SETUP_HELPER"]=helper;Process.Start(cmd);}catch(Exception e){MessageBox.Show(e.Message);}
 return;}
 if(args.Length==2&&args[0]=="/preview"&&Path.GetExtension(args[1])==".png"){
 using(var ui=new Setup()){
 ui.Opacity=0;ui.ShowInTaskbar=false;ui.Show();ui.phase=1;ui.PerformLayout();
 using(var b=new Bitmap(ui.Width,ui.Height)){ui.DrawToBitmap(b,ui.ClientRectangle);b.Save(args[1],System.Drawing.Imaging.ImageFormat.Png);}
 }
 return;}
 Application.Run(new Setup());
 }
}
