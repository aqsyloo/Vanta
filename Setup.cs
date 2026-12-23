using System;
using System.IO;
using System.Reflection;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using Microsoft.Win32;
[assembly:AssemblyVersion("0.9.9.0")]
[assembly:AssemblyProduct("VANTA")]
class Setup:Form {
 static string local=Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
 static string dir=Path.Combine(local,"Programs","VANTA");
 static string exe=Path.Combine(dir,"vanta.exe");
 static string menu=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs),"VANTA.lnk");
 static string key=@"Software\Microsoft\Windows\CurrentVersion\Uninstall\VantaBrowser";
 static bool ru=System.Globalization.CultureInfo.CurrentUICulture.TwoLetterISOLanguageName=="ru";
 static string T(string a,string b){return ru?a:b;}
 Button install=new Button();
 bool done=false,busy=false;
 Setup(){
 Text="VANTA  /  0.9.9   /   Ultimate";Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);ClientSize=new Size(560,410);BackColor=Color.FromArgb(15,15,16);ForeColor=Color.White;StartPosition=FormStartPosition.CenterScreen;FormBorderStyle=FormBorderStyle.FixedSingle;MaximizeBox=false;DoubleBuffered=true;
 install.Bounds=new Rectangle(140,292,280,48);install.BackColor=Color.WhiteSmoke;install.ForeColor=Color.Black;install.FlatStyle=FlatStyle.Flat;install.Font=new Font("Segoe UI",11,FontStyle.Bold);
 install.Text=File.Exists(exe)?T("Обновить VANTA","Update VANTA"):T("Установить VANTA","Install VANTA");
 FormClosing+=delegate(object sender,FormClosingEventArgs e){if(busy)e.Cancel=true;};
 install.Click+=delegate{
 if(busy)return;
 if(done){try{Process.Start(exe);Close();}catch(Exception e){MessageBox.Show(e.Message,"VANTA");}return;}
 busy=true;install.Enabled=false;install.Text=T("Подготовка…","Preparing…");UseWaitCursor=true;
 var worker=new System.ComponentModel.BackgroundWorker();
 worker.WorkerReportsProgress=true;
 worker.DoWork+=delegate{Apply(delegate(int pct){worker.ReportProgress(pct);});};
 worker.ProgressChanged+=delegate(object sender,System.ComponentModel.ProgressChangedEventArgs e){install.Text=T("Установка","Installing")+"  "+e.ProgressPercentage+"%";};
 worker.RunWorkerCompleted+=delegate(object sender,System.ComponentModel.RunWorkerCompletedEventArgs e){
 busy=false;UseWaitCursor=false;install.Enabled=true;done=e.Error==null;
 install.Text=done?T("Открыть VANTA","Open VANTA"):T("Повторить","Retry");Invalidate();
 if(!done)MessageBox.Show(T("Закройте VANTA и повторите установку. ","Close VANTA and try again. ")+e.Error.Message,"VANTA");
 };worker.RunWorkerAsync();};
 Controls.Add(install);
 }
 protected override void OnPaint(PaintEventArgs e){
 var g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;
 using(var pen=new Pen(Color.FromArgb(47,47,49)))for(int i=0;i<48;i++)g.DrawBezier(pen,-50,118+3*i,130,345+i,342,268-3*i,640,118+2*i);
 g.DrawIcon(Icon,new Rectangle(235,50,90,90));
 var fmt=new StringFormat(){Alignment=StringAlignment.Center};
 g.DrawString("V A N T A",new Font("Segoe UI",29,FontStyle.Bold),Brushes.White,280,144,fmt);
 g.DrawString(done?T("Готово","Ready"):T("Ultimate   /   Для Windows","Ultimate   /   For Windows"),new Font("Segoe UI",12),Brushes.Silver,280,210,fmt);
 g.DrawString(@"%LocalAppData%\Programs\VANTA",new Font("Segoe UI",9),Brushes.Gray,280,358,fmt);
 }
 static string caps=@"Software\VANTA\Capabilities", cls=@"Software\Classes\VANTA.URL",reg=@"Software\RegisteredApplications";
 static void Register(){
 using(var k=Registry.CurrentUser.CreateSubKey(cls)){k.SetValue("","VANTA Web Link");k.SetValue("URL Protocol","");using(var c=k.CreateSubKey(@"shell\open\command"))c.SetValue("","\""+exe+"\" \"%1\"");using(var icon=k.CreateSubKey("DefaultIcon"))icon.SetValue("",exe+",0");}
 using(var k=Registry.CurrentUser.CreateSubKey(caps)){k.SetValue("ApplicationName","VANTA");k.SetValue("ApplicationDescription","VANTA browser");k.SetValue("ApplicationIcon",exe+",0");using(var u=k.CreateSubKey("URLAssociations")){u.SetValue("https","VANTA.URL");u.SetValue("http","VANTA.URL");}}
 using(var k=Registry.CurrentUser.CreateSubKey(reg))k.SetValue("VANTA",caps);
 }
 static void Apply(Action<int> progress=null){
 Directory.CreateDirectory(dir);
 if(progress!=null)progress(12);
 if(File.Exists(exe))using(var locked=File.Open(exe,FileMode.Open,FileAccess.ReadWrite,FileShare.None)){}
 foreach(string name in new[]{"vanta.exe","WebView2Loader.dll"}){
 string target=Path.Combine(dir,name),tmp=target+"."+Guid.NewGuid()+".tmp";
 try {
 using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
 using(var file=new FileStream(tmp,FileMode.CreateNew)){
 if(stream==null || stream.Length==0) throw new InvalidDataException(name);
 stream.CopyTo(file);
 file.Flush(true);
 if(file.Length!=stream.Length)throw new IOException(name);
 }
 if(File.Exists(target))File.Replace(tmp,target,null);else File.Move(tmp,target);
 } finally { if(File.Exists(tmp))File.Delete(tmp); }
 if(progress!=null)progress(name=="vanta.exe"?60:85);
 }
 string helper=Path.Combine(dir,"Setup.exe");string source=Assembly.GetExecutingAssembly().Location;if(!String.Equals(source,helper,StringComparison.OrdinalIgnoreCase))File.Copy(source,helper,true);
 dynamic sh=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
 dynamic shortcut=sh.CreateShortcut(menu);shortcut.TargetPath=exe;shortcut.WorkingDirectory=dir;shortcut.Save();Register();
 using(var k=Registry.CurrentUser.CreateSubKey(key)){k.SetValue("DisplayName","VANTA");k.SetValue("DisplayVersion","0.9.9");k.SetValue("DisplayIcon",exe);k.SetValue("UninstallString","\""+helper+"\" /remove");}
 }
 static void RemoveRegistrationAndFiles(){
 File.Delete(exe);File.Delete(Path.Combine(dir,"WebView2Loader.dll"));File.Delete(menu);Registry.CurrentUser.DeleteSubKeyTree(key,false);Registry.CurrentUser.DeleteSubKeyTree(caps,false);Registry.CurrentUser.DeleteSubKeyTree(cls,false);using(var k=Registry.CurrentUser.CreateSubKey(reg))k.DeleteValue("VANTA",false);
 }
 [STAThread]static void Main(string[] args){
 Application.EnableVisualStyles();
 if(args.Length==2&&args[0]=="/afterexit"){
 int pid;if(!Int32.TryParse(args[1],out pid)||!File.Exists(exe))return;
 try{using(var p=Process.GetProcessById(pid)){if(!String.Equals(p.MainModule.FileName,exe,StringComparison.OrdinalIgnoreCase))return;if(!p.WaitForExit(120000))throw new TimeoutException(T("Закройте VANTA","Close VANTA"));}Apply();}catch(Exception e){MessageBox.Show(e.Message,"VANTA");}
 return;
 }
 if(args.Length>0&&args[0]=="/remove"){
 if(MessageBox.Show(T("Удалить VANTA? Данные профиля сохранятся.","Uninstall VANTA and keep profile data?"),"VANTA",MessageBoxButtons.YesNo)!=DialogResult.Yes)return;
 try{RemoveRegistrationAndFiles();
 var cmd=new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,"WindowsPowerShell","v1.0","powershell.exe"),"-NoProfile -Command \"Start-Sleep -Seconds 2; Remove-Item -LiteralPath (Join-Path $env:LOCALAPPDATA 'Programs\\VANTA\\Setup.exe')\"");cmd.UseShellExecute=false;cmd.CreateNoWindow=true;Process.Start(cmd);}catch(Exception e){MessageBox.Show(e.Message);}
 return;}
 Application.Run(new Setup());
 }
}
