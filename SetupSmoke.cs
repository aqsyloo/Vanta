using System;
using System.IO;
using System.Reflection;
using Microsoft.Win32;

class SetupSmoke {
 static Type setup;
 static BindingFlags flags=BindingFlags.NonPublic | BindingFlags.Static;
 static void Override(string field,string value){
 var f=setup.GetField(field,flags);
 f.SetValue(null,value);
 if(!value.Equals(f.GetValue(null)))throw new InvalidOperationException(field);
 }
 static void Check(bool valid,string step){
 if(!valid)throw new InvalidOperationException(step);
 }
 static void CheckScreens(System.Windows.Forms.Form form){
 var fields=BindingFlags.Instance|BindingFlags.NonPublic;
 Func<string,System.Windows.Forms.Control> control=n=>(System.Windows.Forms.Control)setup.GetField(n,fields).GetValue(form);
 Action refresh=()=>setup.GetMethod("RefreshLabels",fields).Invoke(form,null);
 Action<string> capture=name=>{
  using(var bmp=new System.Drawing.Bitmap(form.Width,form.Height)){
   form.DrawToBitmap(bmp,form.ClientRectangle);bmp.Save("qa-setup-"+name+".png");
  }
 };
 var language=(System.Windows.Forms.Button)control("language");
 var desk=(System.Windows.Forms.CheckBox)control("desk");
 var primary=control("install");
 bool original=(bool)setup.GetField("ru",flags).GetValue(null);
 setup.GetField("phase",fields).SetValue(form,1d);
 if(!original)language.PerformClick();
 Check(primary.Text=="Установить VANTA" && control("browse").Visible,"Install screen");
 Check(!control("browse").Bounds.IntersectsWith(control("destination").Bounds),"Folder control overlap");
 capture("ru");
 language.PerformClick();
 Check(primary.Text=="Install VANTA" && !desk.Checked,"English screen");
 capture("en");
 if(original)language.PerformClick();
 setup.GetField("busy",fields).SetValue(form,true);
 setup.GetField("percent",fields).SetValue(form,63);
 setup.GetField("shown",fields).SetValue(form,63d);
 refresh();
 Check(!primary.Enabled&&!language.Enabled&&!desk.Enabled&&!control("quit").Enabled,"Locked install controls");
 capture("progress");
 setup.GetField("busy",fields).SetValue(form,false);
 setup.GetField("done",fields).SetValue(form,true);
 setup.GetField("shown",fields).SetValue(form,100d);
 refresh();
 Check(primary.Enabled&&control("defaults").Visible&&!desk.Visible&&!control("browse").Visible,"Launch screen");
 capture("done");
 }
 [STAThread] static void Main(){
 var root=Path.GetFullPath(Environment.CurrentDirectory);
 var run="qa-installer-"+Guid.NewGuid().ToString("N");
 var dir=Path.Combine(root,run);
 var key=@"Software\"+run;
 var original=Path.Combine(root,"Vanta-Setup-x64.exe");
 Check(File.Exists(original)&&!Directory.Exists(dir)&&Path.GetDirectoryName(dir)==root,"isolated paths");
 using(var old=Registry.CurrentUser.OpenSubKey(key))Check(old==null,"isolated registry");
 Directory.CreateDirectory(dir);
 var test=Path.Combine(dir,"installer-test.exe");
 File.Copy(original,test);
 var app=Assembly.LoadFile(test);
 setup=app.GetType("Setup",true);
 var exe=Path.Combine(dir,"vanta.exe");var menu=Path.Combine(dir,"VANTA.lnk");
 var data=dir;dir=Directory.CreateDirectory(Path.Combine(data,"Programs","VANTA")).FullName;
 exe=Path.Combine(dir,"vanta.exe");
 Override("dir",dir);Override("local",data);Override("exe",exe);Override("menu",menu);
 foreach(var field in new[]{"key","caps","cls","reg"})Override(field,key+@"\"+field);
 var desktop=Path.Combine(dir,"test.lnk");Override("desktop",desktop);setup.GetField("makeDesktop",flags).SetValue(null,true);
 using(var form=(System.Windows.Forms.Form)Activator.CreateInstance(setup,true))
 {form.Opacity=0;form.ShowInTaskbar=false;form.Show();CheckScreens(form);form.Close();}
 var stable=Path.Combine(Directory.CreateDirectory(Path.Combine(data,"VantaVelocityBeta")).FullName,"library.json");
 File.WriteAllText(stable,"preview sample");
 var profile=Path.Combine(Directory.CreateDirectory(Path.Combine(data,"VantaBrowser")).FullName,"library.json");
 File.WriteAllText(profile,"sample");
 var apply=setup.GetMethod("Apply",flags);
 try{
 for(int i=0;i<2;i++){
 if(i==1){
 using(var k=Registry.CurrentUser.OpenSubKey(key+@"\key",true)){k.DeleteValue("InstallLocation");k.SetValue("DisplayVersion","0.9.9");}
 File.WriteAllText(exe,"legacy");
 try{apply.Invoke(null,new object[]{new Action<int>(v=>{if(v==71)throw new IOException("injected");})});throw new Exception("rollback missing");}
 catch(TargetInvocationException ex){Check(ex.InnerException.Message=="injected","rollback point");}
 Check(File.ReadAllText(exe)=="legacy"&&File.ReadAllText(profile)=="sample","rollback");
 Check(Directory.GetFiles(Path.Combine(data,"VantaBackups"),"library.json",SearchOption.AllDirectories).Length>=2,"backup");
 Console.WriteLine("0.9.9 migration, backup and rollback OK");
 }
 apply.Invoke(null,new object[]{null});
 Check(File.Exists(desktop)&&File.Exists(menu)&&File.Exists(Path.Combine(dir,"Setup.exe")),"shortcut");
 foreach(var file in new[]{"vanta.exe","WebView2Loader.dll"}){
 var path=Path.Combine(dir,file);
 using(var src=app.GetManifestResourceStream(file))
 using(var installed=File.OpenRead(path)){
 Check(installed.Length==src.Length,"size");
 using(var sha=System.Security.Cryptography.SHA256.Create()){
 Check(Convert.ToBase64String(sha.ComputeHash(src))==Convert.ToBase64String(sha.ComputeHash(installed)),"payload");}
 }}
 using(var k=Registry.CurrentUser.OpenSubKey(key+@"\key"))Check((string)k.GetValue("DisplayIcon")==exe,"registration");
 Console.WriteLine(i==0?"Install and payload OK":"Upgrade OK");
 }
 using(var locked=File.Open(exe,FileMode.Open,FileAccess.Read,FileShare.None)){
 try{apply.Invoke(null,new object[]{null});throw new Exception("lock not detected");}catch(TargetInvocationException ex){Check(ex.InnerException is IOException,"locked");}}
 Check(File.Exists(exe)&&File.Exists(Path.Combine(data,"VantaBrowser","language.txt")),"preserved");
 Console.WriteLine("Locked file protection OK");
 setup.GetMethod("RemoveRegistrationAndFiles",flags).Invoke(null,null);
 Check(!File.Exists(desktop)&&!File.Exists(menu)&&!File.Exists(exe)&&!File.Exists(Path.Combine(dir,"WebView2Loader.dll"))&&File.ReadAllText(profile)=="sample","uninstall");
 foreach(var field in new[]{"key","caps","cls"})using(var k=Registry.CurrentUser.OpenSubKey(key+@"\"+field))Check(k==null,"unregistration");
 using(var k=Registry.CurrentUser.OpenSubKey(key+@"\reg"))Check(k.GetValue("VANTA")==null,"association");
 Console.WriteLine("Uninstall and profile preservation OK");
 File.Delete(Path.Combine(dir,"Setup.exe"));
 Check(File.ReadAllText(stable)=="preview sample","Preview data changed");
 Console.WriteLine("Preview profile intact");
 }finally{Registry.CurrentUser.DeleteSubKeyTree(key,false);}
 }
}
