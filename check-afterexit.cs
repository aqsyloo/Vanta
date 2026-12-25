// Compile as x64 with the .NET Framework C# compiler, then pass the path
// of a locally built Vanta-Setup-x64.exe. Never use an untrusted executable.
using System;
using System.IO;
using System.Reflection;
using System.Diagnostics;
using System.Threading;
using Microsoft.Win32;

class CheckAfterExit {
    const BindingFlags Fields = BindingFlags.Static | BindingFlags.NonPublic;
    static void Check(bool value, string action) {
        if (!value) throw new InvalidOperationException(action);
    }
    static void Override(Type installer, string name, string value) {
        var field = installer.GetField(name, Fields);
        field.SetValue(null, value);
        Check(value.Equals(field.GetValue(null)), name);
    }

    [STAThread] static int Main(string[] args) {
        if (args.Length == 2 && args[0] == "--wait") {
            Thread.Sleep(1500);
            return int.Parse(args[1]);
        }
        Check(args.Length == 1, "Expected the path of a local VANTA setup build");
        var assembly = Assembly.LoadFile(Path.GetFullPath(args[0]));
        var installer = assembly.GetType("Setup", true);
        var run = "vanta-setup-test-" + Guid.NewGuid().ToString("N");
        string root = Path.Combine(Path.GetTempPath(), run), key = @"Software\" + run;
        Check(!Directory.Exists(root), "Temporary folder collision");
        using (var old = Registry.CurrentUser.OpenSubKey(key))
            Check(old == null, "Registry key collision");
        var target = Directory.CreateDirectory(Path.Combine(root, "Programs", "VANTA")).FullName;
        var exe = Path.Combine(target, "vanta.exe");
        var profile = Path.Combine(Directory.CreateDirectory(Path.Combine(root, "VantaBrowser")).FullName, "library.json");
        File.WriteAllText(profile, "sample");
        File.Copy(Assembly.GetExecutingAssembly().Location, exe);
        Override(installer, "local", root);
        Override(installer, "dir", target);
        Override(installer, "exe", exe);
        Override(installer, "menu", Path.Combine(root, "menu.lnk"));
        Override(installer, "desktop", Path.Combine(root, "desktop.lnk"));
        foreach (var name in new[] {"key", "caps", "cls", "reg"})
            Override(installer, name, key + @"\" + name);
        try {
            using (var entry = Registry.CurrentUser.CreateSubKey(key + @"\key")) {
                entry.SetValue("DisplayVersion", "before");
                entry.SetValue("InstallLocation", target);
            }
            foreach (int status in new[] {1, 0}) {
                var info = new ProcessStartInfo(exe, "--wait " + status) {
                    UseShellExecute = false, CreateNoWindow = true
                };
                using (var child = Process.Start(info)) {
                    var clock = Stopwatch.StartNew();
                    installer.GetMethod("Main", Fields).Invoke(null, new object[] {
                        new[] {"/afterexit", child.Id.ToString()}
                    });
                    Check(child.HasExited && clock.ElapsedMilliseconds >= 1000, "Installer exited before the app");
                }
                using (var entry = Registry.CurrentUser.OpenSubKey(key + @"\key")) {
                    string actual = (string)entry.GetValue("DisplayVersion");
                    Check(actual == (status == 0 ? FileVersionInfo.GetVersionInfo(args[0]).ProductVersion : "before"),
                        "Unexpected upgrade state " + actual);
                }
                Check(File.ReadAllText(profile) == "sample", "Profile changed");
                Console.WriteLine("Exit status " + status + " and profile preservation OK");
            }
        } finally {
            Registry.CurrentUser.DeleteSubKeyTree(key, false);
            Console.WriteLine("Test files in " + root);
        }
        return 0;
    }
}
