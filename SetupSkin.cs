using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Windows.Forms;

partial class Setup {
 static readonly Color Ink=Color.FromArgb(12,14,19);
 static readonly Color Mist=Color.FromArgb(181,189,207);
 static readonly Color Ice=Color.FromArgb(153,229,255);
 static Color Mix(Color a,Color b,float t){
  return Color.FromArgb((int)(a.R+(b.R-a.R)*t),(int)(a.G+(b.G-a.G)*t),(int)(a.B+(b.B-a.B)*t));
 }
 static GraphicsPath Round(Rectangle r,int radius){
  var p=new GraphicsPath();
  int d=Math.Min(Math.Min(r.Width,r.Height),radius*2);
  p.AddArc(r.Left,r.Top,d,d,180,90);p.AddArc(r.Right-d,r.Top,d,d,270,90);
  p.AddArc(r.Right-d,r.Bottom-d,d,d,0,90);p.AddArc(r.Left,r.Bottom-d,d,d,90,90);
  p.CloseFigure();return p;
 }
 static void Panel(Graphics g,Rectangle bounds,int r,Color top,Color bottom,Color rim){
  using(var path=Round(bounds,r))
  using(var fill=new LinearGradientBrush(bounds,top,bottom,90f))
  using(var p=new Pen(rim)){
   g.FillPath(fill,path);g.DrawPath(p,path);
  }
 }
 static void Caption(Graphics g,string value,Rectangle bounds,float px,Color color,bool medium,bool centered){
  using(var f=new Font(medium?"Segoe UI Semibold":"Segoe UI",px,FontStyle.Regular,GraphicsUnit.Pixel))
   TextRenderer.DrawText(g,value,f,bounds,color,TextFormatFlags.NoPadding|TextFormatFlags.NoPrefix|
    TextFormatFlags.SingleLine|TextFormatFlags.VerticalCenter|TextFormatFlags.PreserveGraphicsClipping|
    (centered?TextFormatFlags.HorizontalCenter:TextFormatFlags.Left));
 }
 static void Ring(Graphics g,Control c,int radius){
  using(var path=Round(new Rectangle(1,1,c.Width-3,c.Height-3),radius))
  using(var p=new Pen(Ice,2))g.DrawPath(p,path);
 }
 // Interpolate only while the pointer or a switch changes state.
 sealed class Tween:IDisposable {
  readonly Control owner;
  readonly Timer timer=new Timer{Interval=16};
  public float hover,value;
  public bool down;
  bool active,selected;
  public Tween(Control c){
   owner=c;
   c.MouseEnter+=delegate{active=true;Tick();};
   c.MouseLeave+=delegate{down=active=false;Tick();};
   c.MouseDown+=delegate(object o,MouseEventArgs e){down=e.Button==MouseButtons.Left;Tick();};
   c.MouseUp+=delegate{down=false;Tick();};
   c.EnabledChanged+=delegate{if(!c.Enabled)down=active=false;Tick();};
   c.Disposed+=delegate{Dispose();};
   timer.Tick+=delegate{Tick();};
  }
  public void Select(bool on){selected=on;Tick();}
  void Tick(){
   float a=active?1:0,b=selected?1:0;
   float t=owner.IsHandleCreated && SystemInformation.IsMenuAnimationEnabled ? .32f : 1f;
   hover+=(a-hover)*t;value+=(b-value)*t;
   if(Math.Abs(a-hover)<.02)hover=a;
   if(Math.Abs(b-value)<.02)value=b;
   timer.Enabled=hover!=a||value!=b;
   owner.Invalidate();
  }
  public void Dispose(){timer.Dispose();}
 }
 sealed class ActionKey:Button {
  readonly Tween state;
  readonly string kind;
  public ActionKey(string name){
   kind=name;FlatStyle=FlatStyle.Flat;FlatAppearance.BorderSize=0;
   BackColor=Color.Transparent;UseVisualStyleBackColor=false;
   Cursor=Cursors.Hand;DoubleBuffered=true;
   state=new Tween(this);
  }
  protected override void OnPaint(PaintEventArgs e){
   var g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;
   float t=state.hover;
   bool main=kind=="main",close=kind=="close",lang=kind=="language";
   int y=state.down?3:2,rad=main?27:lang||close?18:16;
   var r=new Rectangle(2,y,Width-5,Height-5);
   Color fg=Enabled?Color.White:Mist;
   if(main){
    Color top=Mix(Color.FromArgb(249,252,255),Color.FromArgb(190,243,255),t);
    Color bottom=Mix(Color.FromArgb(204,222,247),Color.FromArgb(145,198,255),t);
    if(state.down)top=bottom;
    if(!Enabled){top=Color.FromArgb(40,54,76);bottom=Color.FromArgb(24,33,49);}
    Panel(g,r,rad,top,bottom,Enabled?Color.White:Color.FromArgb(80,108,148));
    fg=Enabled?Ink:Color.White;
   } else {
    Color face=Mix(Color.FromArgb(36,39,49),close?Color.FromArgb(169,55,77):Color.FromArgb(65,75,94),t);
    Panel(g,r,rad,state.down?Ink:face,Mix(face,Ink,.36f),Mix(Color.FromArgb(62,67,81),close?Color.Salmon:Ice,t));
   }
   int x=r.X+r.Width/2,cy=r.Y+r.Height/2;
   using(var pen=new Pen(fg,1.6f)){
    pen.StartCap=pen.EndCap=LineCap.Round;pen.LineJoin=LineJoin.Round;
    if(close){
     g.DrawLine(pen,x-4,cy-4,x+4,cy+4);g.DrawLine(pen,x+4,cy-4,x-4,cy+4);
    }else{
     if(lang){
      g.DrawEllipse(pen,x-23,cy-7,14,14);g.DrawEllipse(pen,x-19,cy-7,6,14);
      g.DrawLine(pen,x-23,cy,x-9,cy);r.X+=10;r.Width-=1;
     }
     if(main&&Enabled){
      int a=r.Right-33+(int)(4*t);
      g.DrawLine(pen,a-7,cy,a+8,cy);g.DrawLine(pen,a+1,cy-7,a+8,cy);g.DrawLine(pen,a+1,cy+7,a+8,cy);
     }
     Caption(g,Text,r,main?17:lang?12:14,fg,true,true);
    }
   }
   if(Focused&&ShowFocusCues)Ring(g,this,rad+1);
  }
 }
 sealed class ShortcutSwitch:CheckBox {
  readonly Tween state;
  public ShortcutSwitch(){
   state=new Tween(this);Cursor=Cursors.Hand;DoubleBuffered=true;
   CheckedChanged+=delegate{state.Select(Checked);};
  }
  protected override void OnPaint(PaintEventArgs e){
   var g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;
   var r=new Rectangle(2,2,Width-5,Height-5);
   var edge=Mix(Color.FromArgb(47,51,62),Color.FromArgb(99,133,165),state.hover);
   var fill=Mix(Color.FromArgb(22,25,32),Color.FromArgb(32,39,50),state.hover);
   Panel(g,r,14,fill,Mix(Ink,fill,.72f),edge);
   int x=r.Right-53,y=Height/2-11;
   float v=state.value;
   Color track=Mix(Color.FromArgb(56,60,71),Ice,v);
   Panel(g,new Rectangle(x,y,38,21),11,track,track,Mix(Color.FromArgb(92,99,111),Ice,v));
   using(var thumb=new SolidBrush(Mix(Color.White,Ink,v)))g.FillEllipse(thumb,x+3+(int)(17*v),y+3,15,15);
   Caption(g,Text,new Rectangle(19,0,Width-80,Height),14,Enabled?Color.White:Mist,false,false);
   if(Focused&&ShowFocusCues)Ring(g,this,15);
  }
 }
 Button ActionButton(Rectangle rect,string kind,int index){
  var b=new ActionKey(kind){Bounds=rect,TabIndex=index};
  Controls.Add(b);return b;
 }
 sealed class FolderLabel:Label {
  protected override void OnPaint(PaintEventArgs e){
   TextRenderer.DrawText(e.Graphics,Text,Font,ClientRectangle,ForeColor,
    TextFormatFlags.PathEllipsis|TextFormatFlags.SingleLine|TextFormatFlags.NoPadding|
    TextFormatFlags.VerticalCenter|TextFormatFlags.NoPrefix);
  }
 }
 // Match the facets of mark.svg at any animation scale.
 static void Logo(Graphics g,int size){
  var old=g.Save();
  g.TranslateTransform(320,75);g.ScaleTransform(size/432f,size/432f);g.TranslateTransform(-640,-535);
  using(var a=new LinearGradientBrush(new Point(540,410),new Point(640,603),Color.FromArgb(179,185,201),Color.White))
  using(var b=new LinearGradientBrush(new Point(658,449),new Point(764,620),Color.White,Color.FromArgb(174,184,204))){
   Polygon(g,Brushes.White,434,354,584,411,625,482,603,519,557,440,517,425,601,570,544,548);
   Polygon(g,Brushes.White,617,545,695,411,847,354,736,548,679,570,762,425,723,440,640,584);
   Polygon(g,Brushes.White,564,584,621,605,640,638,659,605,716,584,640,716);
   Polygon(g,a,517,425,601,570,544,548);
   Polygon(g,a,557,440,584,411,625,482,603,519);
   Polygon(g,a,679,570,762,425,736,548);
   Polygon(g,b,695,411,847,354,723,440);
   Polygon(g,b,640,529,723,440,640,584);
   Polygon(g,b,640,638,659,605,716,584);
  }
  g.Restore(old);
 }
 static void Polygon(Graphics g,Brush brush,params int[] v){
  var points=new Point[v.Length/2];
  for(int k=0;k<points.Length;k++)points[k]=new Point(v[k*2],v[k*2+1]);
  g.FillPolygon(brush,points);
 }
 Bitmap backdrop;
 static void Glow(Graphics g,int x,int y,int w,int h,Color c){
  using(var path=new GraphicsPath()){
   path.AddEllipse(x-w,y-h,w*2,h*2);
   using(var glow=new PathGradientBrush(path)){
    glow.CenterColor=c;glow.SurroundColors=new[]{Color.FromArgb(0,c)};
    g.FillPath(glow,path);
   }
  }
 }
 static Bitmap Header(){
  var img=new Bitmap(640,254);
  using(var g=Graphics.FromImage(img)){
   g.Clear(Ink);g.SmoothingMode=SmoothingMode.AntiAlias;
   Glow(g,150,86,285,168,Color.FromArgb(80,46,130,215));
   Glow(g,550,110,296,156,Color.FromArgb(86,139,92,235));
   var rand=new Random(170);
   for(int i=0;i<380;i++){
    int x=rand.Next(640),y=rand.Next(240);
    float s=i%21==0?2:1;
    using(var b=new SolidBrush(Color.FromArgb(rand.Next(35,170),224,238,255)))g.FillEllipse(b,x,y,s,s);
   }
   var tint=chosen==3?Color.FromArgb(95,102,127):chosen==2?Color.FromArgb(203,228,251):chosen==1?Color.FromArgb(125,231,249):Color.FromArgb(160,170,255);
   // Static optical layers. Animate only the logo and button feedback.
   for(int layer=0;layer<5;layer++){
    int x=-178+layer*31, y=54+layer*6;
    using(var path=new GraphicsPath()){
     path.AddEllipse(x,y,990,595);
     using(var wash=new LinearGradientBrush(new Rectangle(0,y,640,173),Color.FromArgb(86,tint),Color.FromArgb(10,Ice),90f))g.FillPath(wash,path);
     using(var rim=new Pen(Color.FromArgb(142-layer*13,Mix(Ice,tint,layer*.2f)),1.6f))g.DrawPath(rim,path);
    }
   }
   Glow(g,104,121,160,119,Color.FromArgb(186,tint));
   Glow(g,540,121,160,119,Color.FromArgb(196,Ice));
   using(var shadow=new SolidBrush(Color.FromArgb(239,8,12,22)))g.FillEllipse(shadow,-60,85,760,310);
   Glow(g,318,123,246,211,Color.FromArgb(255,10,13,22));
   Glow(g,318,131,232,174,Color.FromArgb(240,10,13,22));
   using(var fade=new LinearGradientBrush(new Rectangle(0,142,640,111),Color.FromArgb(0,Ink),Ink,90f))
    g.FillRectangle(fade,0,142,640,111);
  }
  return img;
 }
 // Geometric outlines from wordmark.svg.
 static void Wordmark(Graphics g){
  var old=g.Save();
  g.TranslateTransform(320,149);g.ScaleTransform(.24f,.24f);g.TranslateTransform(-640,-852);
  using(var path=new GraphicsPath()){
   Action<int[]> add=delegate(int[] v){
    var points=new Point[v.Length/2];
    for(int k=0;k<points.Length;k++)points[k]=new Point(v[k*2],v[k*2+1]);
    path.AddPolygon(points);
   };
   add(new[]{233,779,268,779,318,892,369,779,403,779,335,925,301,925});
   add(new[]{384,925,454,779,487,779,558,925,523,925,509,895,452,895,465,869,497,869,470,811,417,925});
   add(new[]{577,925,577,779,612,779,692,878,692,779,722,779,722,925,688,925,608,826,608,925});
   add(new[]{746,779,885,779,885,807,832,807,832,925,799,925,799,807,746,807});
   add(new[]{873,925,943,779,976,779,1046,925,1012,925,998,895,941,895,954,869,986,869,959,811,906,925});
   using(var b=new LinearGradientBrush(new Rectangle(233,775,814,156),Color.White,Color.FromArgb(200,218,248),90f))g.FillPath(b,path);
  }
  g.Restore(old);
 }
 protected override void OnPaint(PaintEventArgs e){
  var g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;
  if(e.ClipRectangle.Top<254)g.DrawImageUnscaled(backdrop,0,0);
  Caption(g,"L U M E N    /    2.0.0   RC",new Rectangle(28,16,270,36),12,Color.FromArgb(209,222,247),true,false);
  int size=99-(int)(9*Math.Pow(1-phase,3));
  Logo(g,size);
  Wordmark(g);
  Caption(g,done?T("Установка завершена","Installation complete"):T("Windows x64   ·   Отдельный профиль версии RC","Windows x64   ·   Separate RC profile"),new Rectangle(0,176,640,30),15,done?Ice:Mist,false,true);
  Caption(g,done?T("Установлено в","Installed in"):T("Папка установки","Install location"),new Rectangle(38,229,500,24),15,Color.White,true,false);
  Panel(g,new Rectangle(38,263,563,58),14,Color.FromArgb(22,25,32),Color.FromArgb(17,19,25),Color.FromArgb(51,55,67));
  using(var pen=new Pen(Ice,1.6f)){
   pen.LineJoin=LineJoin.Round;
   g.DrawPolygon(pen,new[]{new Point(57,284),new Point(64,284),new Point(67,287),new Point(76,287),new Point(76,300),new Point(57,300)});
   g.DrawLine(pen,57,290,76,290);
  }
  if(!done)Caption(g,T("Ярлыки и данные","Shortcuts and data"),new Rectangle(38,338,500,24),15,Color.White,true,false);
  if(busy||done){
   Panel(g,new Rectangle(40,501,558,4),2,Color.FromArgb(45,50,62),Color.FromArgb(45,50,62),Color.FromArgb(45,50,62));
   if(shown>1)using(var path=Round(new Rectangle(40,501,(int)(558*shown/100),4),2))
    using(var b=new LinearGradientBrush(new Rectangle(40,501,558,4),Ice,Color.FromArgb(186,159,255),0f))g.FillPath(b,path);
  }
  using(var border=new Pen(Color.FromArgb(54,58,70)))g.DrawRectangle(border,0,0,639,608);
 }
}
