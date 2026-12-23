using System;
using System.IO;
using System.Reflection;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using Microsoft.Win32;
[assembly:AssemblyVersion("1.0.0.0")]
[assembly:AssemblyProduct("VANTA")]
[assembly:AssemblyInformationalVersion("1.0.0")]
class Setup:Form {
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
 static bool makeDesktop=false,makeMenu=true;
 bool busy,done;
 int percent;
 double shown,phase;
 Timer pulse=new Timer{Interval=16};
 Button defaults;
 Point drag;
 Icon brand;
 Button install,language,browse,quit;
 CheckBox start,desk,migrate;
 static bool importRC;
 static string Profile(bool rc){return Path.Combine(local,rc?"VantaBrowserRC":"VantaBrowser");}
 static bool CanImport(){
 return File.Exists(Path.Combine(Profile(true),"library.json")) &&
 !File.Exists(Path.Combine(Profile(false),"library.json")) && !File.Exists(Path.Combine(Profile(false),"vault.bin"));
 }
 static void CopyData(string source,string target){
 foreach(var name in new[]{"library.json","recovery.json","vault.bin","language.txt"}){
 var from=Path.Combine(source,name);
 if(File.Exists(from)&&(File.GetAttributes(from)&FileAttributes.ReparsePoint)==0)
 File.Copy(from,Path.Combine(target,name),false);
 }
 }
 Label destination;
 Button ActionButton(Rectangle rect,bool primary){
 var b=new Button{Bounds=rect,FlatStyle=FlatStyle.Flat,BackColor=primary?Color.WhiteSmoke:Color.FromArgb(36,37,41),ForeColor=primary?Color.Black:Color.White,Font=new Font("Segoe UI",primary?11:9,FontStyle.Bold),Cursor=Cursors.Hand};
 b.FlatAppearance.BorderSize=0;Controls.Add(b);return b;
 }
 static string Registered(){
 using(var k=Registry.CurrentUser.OpenSubKey(key)){
 if(k==null)return null;
 var path=k.GetValue("InstallLocation") as string;
 if(!String.IsNullOrEmpty(path))return path;
 // The legacy setup only registered DisplayIcon and used a fixed path.
 string legacy=Path.Combine(local,"Programs","VANTA");
 return (string)k.GetValue("DisplayName")=="VANTA" &&
 String.Equals(k.GetValue("DisplayIcon") as string,Path.Combine(legacy,"vanta.exe"),StringComparison.OrdinalIgnoreCase)?legacy:null;
 }
 }
 static void SetDirectory(string value){dir=Path.GetFullPath(value);exe=Path.Combine(dir,"vanta.exe");}
 void RefreshLabels(){
 defaults.Visible=done;defaults.Text=T("Приложения по умолчанию Windows","Default apps in Windows");start.Visible=desk.Visible=!done;
 language.Text=ru?"EN":"RU";browse.Text=T("Изменить","Change");
 start.Text=T("Ярлык в меню «Пуск»","Start menu shortcut");desk.Text=T("Ярлык на рабочем столе","Desktop shortcut");
 migrate.Visible=!done&&CanImport();migrate.Enabled=!busy;
 migrate.Text=T("Перенести библиотеку и хранилище из RC","Import library and vault from RC");
 destination.Text=dir;
 install.Text=done?T("Запустить VANTA","Launch VANTA"):busy?T("Установка","Installing")+"   "+percent+"%":File.Exists(exe)?T("Обновить VANTA","Update VANTA"):T("Установить VANTA","Install VANTA");
 browse.Enabled=!busy&&!done&&Registered()==null;
 language.Enabled=quit.Enabled=!busy;
 start.Enabled=desk.Enabled=!busy&&!done;install.Enabled=!busy;
 Invalidate();
 }
 Setup(){
 Text=product+"  /  1.0.0";Icon=Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location);
 using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("vanta.ico"))brand=new Icon(stream,128,128);
 pulse.Tick+=delegate{phase=Math.Min(1,phase+.038);shown+=(percent-shown)*.16;if(Math.Abs(shown-percent)<.15)shown=percent;Invalidate();if(phase==1&&shown==percent)pulse.Stop();};
 Shown+=delegate{pulse.Start();};
 FormClosed+=delegate{pulse.Dispose();brand.Dispose();};
 ClientSize=new Size(620,504);BackColor=Color.FromArgb(14,15,18);ForeColor=Color.White;StartPosition=FormStartPosition.CenterScreen;
 FormBorderStyle=FormBorderStyle.None;DoubleBuffered=true;Font=new Font("Segoe UI",10);
 MouseDown+=delegate(object o,MouseEventArgs e){drag=e.Location;};
 MouseMove+=delegate(object o,MouseEventArgs e){if(e.Button==MouseButtons.Left)Location=new Point(Left+e.X-drag.X,Top+e.Y-drag.Y);};
 quit=ActionButton(new Rectangle(565,16,36,29),false);quit.Text="×";quit.Click+=delegate{Close();};
 language=ActionButton(new Rectangle(512,16,45,29),false);
 language.Click+=delegate{ru=!ru;RefreshLabels();};
 destination=new Label{Bounds=new Rectangle(39,296,420,32),AutoEllipsis=true,TextAlign=ContentAlignment.MiddleLeft,ForeColor=Color.Gainsboro};
 Controls.Add(destination);
 browse=ActionButton(new Rectangle(470,296,112,32),false);
 browse.Click+=delegate{using(var f=new FolderBrowserDialog{Description=T("Выберите папку для VANTA","Choose the parent folder for VANTA")})if(f.ShowDialog()==DialogResult.OK){SetDirectory(Path.Combine(f.SelectedPath,product));RefreshLabels();}};
 start=new CheckBox{Bounds=new Rectangle(40,330,245,30),Checked=Registered()==null||File.Exists(menu)};
 desk=new CheckBox{Bounds=new Rectangle(299,330,290,30),Checked=File.Exists(desktop)};
 migrate=new CheckBox{Bounds=new Rectangle(40,361,540,29)};
 Controls.Add(migrate);Controls.Add(start);Controls.Add(desk);
 defaults=ActionButton(new Rectangle(39,348,542,36),false);defaults.Visible=false;
 defaults.Click+=delegate{try{Process.Start(new ProcessStartInfo("ms-settings:defaultapps"){UseShellExecute=true});}catch(Exception e){MessageBox.Show(e.Message,product);}};
 install=ActionButton(new Rectangle(39,416,542,50),true);
 install.Click+=delegate{
 if(busy)return;
 if(done){try{Process.Start(exe);Close();}catch(Exception e){MessageBox.Show(e.Message,product);}return;}
 importRC=migrate.Visible&&migrate.Checked;makeDesktop=desk.Checked;makeMenu=start.Checked;busy=true;percent=0;RefreshLabels();
 var worker=new System.ComponentModel.BackgroundWorker{WorkerReportsProgress=true};
 worker.DoWork+=delegate{Apply(delegate(int pct){worker.ReportProgress(pct);});};
 worker.ProgressChanged+=delegate(object o,System.ComponentModel.ProgressChangedEventArgs e){percent=e.ProgressPercentage;pulse.Start();RefreshLabels();};
 worker.RunWorkerCompleted+=delegate(object o,System.ComponentModel.RunWorkerCompletedEventArgs e){
 busy=false;done=e.Error==null;percent=done?100:0;pulse.Start();RefreshLabels();worker.Dispose();
 if(!done)MessageBox.Show(e.Error.Message,product);};
 worker.RunWorkerAsync();};
 FormClosing+=delegate(object sender,FormClosingEventArgs e){if(busy)e.Cancel=true;};
 AcceptButton=install;CancelButton=quit;RefreshLabels();
 }
 protected override void OnPaint(PaintEventArgs e){
 var g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;
 using(var gradient=new LinearGradientBrush(new Rectangle(0,0,620,245),Color.FromArgb(37,39,46),BackColor,90f))g.FillRectangle(gradient,0,0,620,245);
 for(int i=0;i<38;i++)using(var p=new Pen(Color.FromArgb(16+i,185,196,217),.8f)){
 g.DrawBezier(p,-10,80+i*3,147,4+i*4,195,282-i*2,315,144+i);
 g.DrawBezier(p,315,144+i,420,21+i*4,542,246-i*4,640,129+i*2);}
 using(var brush=new LinearGradientBrush(new Rectangle(0,0,620,225),Color.Transparent,BackColor,90f))g.FillRectangle(brush,0,0,620,225);
 int size=86-(int)(18*Math.Pow(1-phase,3));g.DrawIcon(brand,new Rectangle(310-size/2,89-size/2,size,size));
 using(var f=new Font("Segoe UI",24,FontStyle.Bold))
 using(var tag=new Font("Segoe UI",9,FontStyle.Bold))
 using(var fmt=new StringFormat{Alignment=StringAlignment.Center}){
 g.DrawString("E C L I P S E     /     1.0.0",tag,Brushes.Silver,25,22);
 g.DrawString("V A N T A",f,Brushes.White,310,134,fmt);
 g.DrawString(done?T("Готово к запуску","Ready to launch"):T("Браузер для Windows x64","Browser for Windows x64"),Font,Brushes.Silver,310,189,fmt);
 g.DrawString(T("ПАПКА УСТАНОВКИ","INSTALL LOCATION"),tag,Brushes.Gray,39,269);}
 g.FillRectangle(Brushes.DimGray,40,396,540,2);g.FillRectangle(Brushes.White,40,396,(int)(540*shown/100),2);
 g.DrawRectangle(Pens.DimGray,0,0,619,503);
 }
 static void Register(){
 using(var k=Registry.CurrentUser.CreateSubKey(cls)){k.SetValue("","VANTA Web Link");k.SetValue("URL Protocol","");using(var c=k.CreateSubKey(@"shell\open\command"))c.SetValue("","\""+exe+"\" \"%1\"");using(var icon=k.CreateSubKey("DefaultIcon"))icon.SetValue("",exe+",0");}
 using(var k=Registry.CurrentUser.CreateSubKey(caps)){k.SetValue("ApplicationName","VANTA");k.SetValue("ApplicationDescription","VANTA browser");k.SetValue("ApplicationIcon",exe+",0");using(var u=k.CreateSubKey("URLAssociations")){u.SetValue("https","VANTA.URL");u.SetValue("http","VANTA.URL");}}
 using(var k=Registry.CurrentUser.CreateSubKey(reg))k.SetValue("VANTA",caps);
 }
 static void Shortcut(string path,bool create){
 dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
 dynamic link=shell.CreateShortcut(path);
 if(File.Exists(path)&&!String.Equals((string)link.TargetPath,exe,StringComparison.OrdinalIgnoreCase))return;
 if(!create){File.Delete(path);return;}
 link.TargetPath=exe;link.WorkingDirectory=dir;link.Save();
 }
 static void Apply(Action<int> progress=null){
 foreach(var reserved in new[]{Profile(false),Profile(true),Path.Combine(local,"VantaBackups")}){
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
 if(upgrade||File.Exists(Path.Combine(Profile(false),"library.json"))){
 var backup=Directory.CreateDirectory(Path.Combine(local,"VantaBackups",DateTime.UtcNow.ToString("yyyyMMdd-HHmmss")+"-"+Guid.NewGuid().ToString("N").Substring(0,8)));
 CopyData(Profile(false),backup.FullName);
 if(upgrade)foreach(string path in files)if(File.Exists(path))File.Copy(path,Path.Combine(backup.FullName,Path.GetFileName(path)));
 }
 for(int i=0;i<names.Length;i++){
 if(File.Exists(files[i]))File.Replace(staged[i],files[i],backups[i]=staged[i]+".bak");
 else File.Move(staged[i],files[i]);
 written++;
 if(progress!=null)progress(55+i*8);
 }
 var profile=Directory.CreateDirectory(Path.Combine(local,"VantaBrowser"));
 if(importRC&&CanImport()){
 var staging=Directory.CreateDirectory(Path.Combine(local,"VantaImport-"+Guid.NewGuid().ToString("N")));
 CopyData(Profile(true),staging.FullName);
 foreach(var name in new[]{"vault.bin","library.json"}){
 var original=Path.Combine(staging.FullName,name);
 if(File.Exists(original))File.Move(original,Path.Combine(profile.FullName,name));
 }
 foreach(var name in new[]{"recovery.json","language.txt"})File.Delete(Path.Combine(staging.FullName,name));
 Directory.Delete(staging.FullName);
 }
 var lang=Path.Combine(profile.FullName,"language.txt");
 if(!File.Exists(lang))File.WriteAllText(lang,ru?"ru":"en");
 Shortcut(menu,makeMenu);Shortcut(desktop,makeDesktop);Register();
 using(var k=Registry.CurrentUser.CreateSubKey(key)){
 k.SetValue("DisplayName",product);k.SetValue("DisplayVersion","1.0.0");k.SetValue("DisplayIcon",exe);
 k.SetValue("InstallLocation",dir);k.SetValue("UninstallString","\""+helper+"\" /remove");}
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
 using(var k=Registry.CurrentUser.CreateSubKey(reg))k.DeleteValue("VANTA",false);
 }
 [STAThread]static void Main(string[] args){
 Application.EnableVisualStyles();
 string installed=Registered();
 if(installed!=null)SetDirectory(installed);
 if(args.Length==2&&args[0]=="/afterexit"){
 int pid;if(installed==null||!Int32.TryParse(args[1],out pid)||pid<=0||!File.Exists(exe))return;
 try{
 Process old=null;
 try{old=Process.GetProcessById(pid);}catch(ArgumentException){}
 if(old!=null)using(old){
 if(!old.HasExited&&!String.Equals(old.MainModule.FileName,exe,StringComparison.OrdinalIgnoreCase))return;
 if(!old.WaitForExit(120000))throw new TimeoutException(T("Закройте VANTA","Close VANTA"));
 }
 makeMenu=File.Exists(menu);makeDesktop=File.Exists(desktop);Apply();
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
 Application.Run(new Setup());
 }
}
