// Input stays inside the disposable VANTA process. Sending mouse messages
// to the actual WebView2 child is essential: a CDP click can mask focus loss.
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

class AddressInput {
    delegate bool Visit(IntPtr hwnd,IntPtr data);
    [StructLayout(LayoutKind.Sequential)] struct Rect { public int x,y,r,b; }
    [StructLayout(LayoutKind.Sequential)] struct Gui {
        public int size, flags;
        public IntPtr active,focus,capture,menu,move,caret;
        public Rect rc;
    }
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr w);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr parent,Visit callback,IntPtr data);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h,int id,IntPtr key,IntPtr pos);
    [DllImport("user32.dll")] static extern int GetClassName(IntPtr w,StringBuilder name,int n);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr w,out Rect rect);
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out int id);
    [DllImport("user32.dll")] static extern bool GetGUIThreadInfo(uint tid,ref Gui s);

    static int Main(string[] args) {
        SetProcessDPIAware();
        var p=Process.GetProcessById(int.Parse(args[0]));
        var host=p.MainWindowHandle;
        if((p.ProcessName!="vanta" && p.ProcessName!="VANTA-Lumen" && p.ProcessName!="VANTA-Lumen-Beta") || host==IntPtr.Zero) return 1;
        bool page=args[1]=="page", typing=args[1]=="type";
        if(page) SetForegroundWindow(host);
        Rect frame;
        int pid;
        var gui=new Gui {size=Marshal.SizeOf(typeof(Gui))};
        if(!GetWindowRect(host,out frame) ||
           !GetGUIThreadInfo(GetWindowThreadProcessId(host,out pid),ref gui)) return 2;

        var target=IntPtr.Zero;
        EnumChildWindows(host,(w,_)=>{
            if(!IsWindowVisible(w)) return true;
            if(typing) {
                if(w==gui.focus) target=w;
                return target==IntPtr.Zero;
            }
            var name=new StringBuilder(160);
            GetClassName(w,name,160);
            Rect r;
            if(name.ToString()!="Chrome_RenderWidgetHostHWND" || !GetWindowRect(w,out r)) return true;
            if((r.y-frame.y>60)==page && r.b-r.y>250) target=w;
            return target==IntPtr.Zero;
        },IntPtr.Zero);
        if(target==IntPtr.Zero) return 3;
        if(typing) {
            if(args[2]=="Escape" || args[2]=="Enter"){
                int vk=args[2]=="Escape"?27:13;
                int scan=(args[2]=="Escape"?1:28)<<16;
                PostMessage(target,0x100,(IntPtr)vk,(IntPtr)(scan|1));
                Thread.Sleep(35);
                PostMessage(target,0x101,(IntPtr)vk,(IntPtr)(scan|1|unchecked((int)0xc0000000)));
                return 0;
            }
            foreach(char c in args[2]) {
                if(!PostMessage(target,0x102,(IntPtr)c,IntPtr.Zero)) return 4;
                Thread.Sleep(30);
            }
            return 0;
        }
        int x=int.Parse(args[2]),y=int.Parse(args[3]),end=args.Length==5?int.Parse(args[4]):x;
        var pos=(IntPtr)(x+y*65536);
        PostMessage(target,0x200,IntPtr.Zero,pos);
        Thread.Sleep(45);
        PostMessage(target,0x201,(IntPtr)1,pos);
        Thread.Sleep(60);
        if(end!=x) for(int j=1;j<=15;j++){
            pos=(IntPtr)(x+(end-x)*j/15+y*65536);
            PostMessage(target,0x200,(IntPtr)1,pos);
            Thread.Sleep(14);
        }
        return PostMessage(target,0x202,IntPtr.Zero,pos) ? 0 : 5;
    }
}
