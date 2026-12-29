package io.github.aqsyloo.vanta;

import android.app.*;
import android.content.*;
import android.content.res.Configuration;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.*;
import android.text.*;
import android.view.*;
import android.view.inputmethod.*;
import android.webkit.*;
import android.widget.*;
import java.util.ArrayList;
import java.util.Locale;
import org.json.*;
import androidx.webkit.ProfileStore;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

public final class BrowserActivity extends Activity {
    private static final int INK=0xff0c0d10, PANEL=0xff202126, WHITE=0xfffafafa,
            FAINT=0xff999aa1, MINT=0xffbddcff, FILL=-1, WRAP=-2;
    private static final class Tab {
        Tab parent;
        String resumeUrl=""; double resumeRatio,resumeTime;
        String draft;
        int draftStart,draftEnd;
        String url="", title="";
        WebView page;
        boolean failed, loading, secret, pinned, compactLight;
        String language35="";
        boolean media35;
        int scrollY,accent=MINT; volatile boolean except;
        long idleSince,lastPreview;
        String group="";
        TextView caption;
    }

    private final ArrayList<Tab> tabs=new ArrayList<>();
    private final ArrayList<String> marks=new ArrayList<>();
    private Tab active;
    private boolean ru, wide;
    private SharedPreferences prefs;
    private LinearLayout root, strip, rightStrip, tabHeader;
    private FrameLayout content;
    private EditText address;
    private ImageButton back, next, refresh, star;
    private ProgressBar progress;
    private HorizontalScrollView rail, rightRail;

    private String tr(String en,String russian) { return ru ? russian : en; }
    private int dp(int value) { return Math.round(value*getResources().getDisplayMetrics().density); }
    private LinearLayout row(boolean column) {
        LinearLayout l=new LinearLayout(this);
        l.setOrientation(column ? LinearLayout.VERTICAL : LinearLayout.HORIZONTAL);
        l.setGravity(Gravity.CENTER);
        return l;
    }
    private LinearLayout.LayoutParams flex() {
        return new LinearLayout.LayoutParams(0,FILL,1f);
    }
    private GradientDrawable pill(int color,int radius) {
        GradientDrawable bg=new GradientDrawable();
        bg.setColor(color);
        bg.setCornerRadius(dp(radius));
        return bg;
    }
    // A baked gradient keeps the toolbar inexpensive over a live WebView.
    private GradientDrawable lens(int radius,int tint,int opacity){
        GradientDrawable surface=new GradientDrawable();
        surface.setCornerRadius(dp(radius));
        surface.setOrientation(GradientDrawable.Orientation.TL_BR);
        tintLens(surface,tint,opacity);
        surface.setStroke(dp(1),prefs!=null&&finishIndex()==3?0x77e8faff:0x51ffffff);
        return surface;
    }
    private static final String[] FINISHES={"Crystal","Frost","Obsidian","Diamond"};
    private int finishIndex(){return Math.max(0, Math.min(3,prefs.getInt("lumen.finish",3)));}
    private int duration(int ms){
        if(!motionEnabled())return 0;
        return Math.round(ms*new float[]{.75f,1f,1.24f}[prefs.getInt("lumen.speed",1)]);
    }
    private void materials(){
        LinearLayout view=row(true);
        view.setPadding(dp(18),0,dp(18),0);
        RadioGroup group=new RadioGroup(this);
        for(int i=0;i<FINISHES.length;i++){
            RadioButton radio=new RadioButton(this);radio.setText(FINISHES[i]);radio.setId(i+1);
            radio.setTextColor(WHITE);group.addView(radio,FILL,dp(46));
        }
        group.check(finishIndex()+1);view.addView(group,FILL,WRAP);
        TextView label=text("",14,MINT);view.addView(label,FILL,dp(32));
        SeekBar veil=new SeekBar(this);
        veil.setContentDescription(tr("Transparency","Прозрачность"));veil.setMax(95);
        veil.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){
            public void onProgressChanged(SeekBar s,int v,boolean user){
                label.setText(tr("Transparency","Прозрачность")+"  ·  "+v+"%");
            }
            public void onStartTrackingTouch(SeekBar s){}
            public void onStopTrackingTouch(SeekBar s){}
        });
        int initial=prefs.getInt("glass",72);
        label.setText(tr("Transparency","Прозрачность")+"  ·  "+initial+"%");
        veil.setProgress(initial);view.addView(veil,FILL,dp(40));
        Runnable refresh=()->{
            boolean enabled=group.getCheckedRadioButtonId()==4&&!prefs.getBoolean("oled",false);
            veil.setEnabled(enabled);label.setAlpha(enabled?1f:.5f);
        };
        group.setOnCheckedChangeListener((g,id)->refresh.run());refresh.run();
        Spinner motion=new Spinner(this);
        motion.setAdapter(new ArrayAdapter<>(this,android.R.layout.simple_spinner_dropdown_item,
            new String[]{tr("Fast motion","Быстро"),tr("Smooth motion","Плавно"),tr("Gentle motion","Мягко")}));
        motion.setSelection(prefs.getInt("lumen.speed",1));view.addView(motion,FILL,dp(48));
        CheckBox launch=new CheckBox(this);
        launch.setText(tr("Launch animation · 3.5 s","Заставка · 3,5 с"));launch.setTextColor(WHITE);
        launch.setChecked(prefs.getBoolean("launch34",true));view.addView(launch,FILL,dp(44));
        ScrollView scroll=new ScrollView(this);scroll.addView(view);
        showMenu(new AlertDialog.Builder(this).setTitle("HyperGlass").setView(scroll)
            .setNegativeButton(android.R.string.cancel,null)
            .setPositiveButton(tr("Apply","Применить"),(d,n)->{
                prefs.edit().putInt("lumen.finish",group.getCheckedRadioButtonId()-1).putInt("glass",veil.getProgress())
                    .putBoolean("launch34",launch.isChecked()).putInt("lumen.speed",Math.max(0,motion.getSelectedItemPosition())).apply();
                layout();feedback();
            }));
    }
    private void tintLens(GradientDrawable surface,int tint,int alpha){
        int r=Color.red(tint)/12,g=Color.green(tint)/12,b=Color.blue(tint)/12;
        int mode=prefs==null?0:finishIndex();
        if(mode==2 || (prefs!=null && prefs.getBoolean("oled",false))){surface.setColor(0xff101116);return;}
        if(mode==1){surface.setColors(new int[]{0xfa434956,0xfa252935,0xfa303748});return;}
        if(mode==3){
            boolean dense=alpha>=244;
            int transparency=Math.min(95,Math.max(0,prefs.getInt("glass",72)));
            if(!dense)alpha=Math.max(65,Math.round(255-(255-alpha*.35f)*transparency/100f));
            int a=dense?alpha-18:Math.max(40,alpha-Math.round(52*transparency/100f));
            surface.setColors(new int[]{
                Color.argb(alpha,113+r,120+g,146+b),Color.argb(a,29+r,36+g,48+b),
                Color.argb(a,15+r,17+g,24+b),Color.argb(a,25+r,30+g,45+b),
                Color.argb(alpha,47+r,72+g,91+b)});
            return;
        }
        surface.setColors(new int[]{
            Color.argb(alpha,48+r,52+g,61+b),Color.argb(alpha,19+r,21+g,29+b),
            Color.argb(alpha,28+r,31+g,43+b)});
    }
    private android.graphics.drawable.Drawable softPress(){
        android.graphics.drawable.StateListDrawable state=new android.graphics.drawable.StateListDrawable();
        state.addState(new int[]{android.R.attr.state_pressed},pill(0x24ffffff,24));
        state.addState(new int[]{android.R.attr.state_focused},pill(0x454fd9bf,24));
        state.addState(new int[]{},pill(Color.TRANSPARENT,24));
        return state;
    }
    private TextView text(String label,int size,int color) {
        TextView t=new TextView(this);
        t.setText(label);
        t.setTextSize(size);
        t.setTextColor(color);
        t.setGravity(Gravity.CENTER);
        t.setSingleLine();
        t.setEllipsize(TextUtils.TruncateAt.END);
        return t;
    }
    private ImageButton button(int icon,String label,Runnable task) {
        ImageButton b=new ImageButton(this);
        b.setImageResource(icon);
        b.setScaleType(ImageView.ScaleType.FIT_CENTER);
        int p=dp(icon==R.drawable.mark ? 10 : 13);
        b.setPadding(p,p,p,p);
        b.setContentDescription(label);
        b.setBackground(softPress());
        b.setOnClickListener(v->task.run());
        b.setLayoutParams(new LinearLayout.LayoutParams(dp(48),dp(48)));
        return b;
    }
    private void enabled(View v,boolean yes) {
        v.setEnabled(yes);
        v.setAlpha(yes ? 1f : .32f);
    }

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        try{buildTag="v"+getPackageManager().getPackageInfo(getPackageName(),0).versionName;}
        catch(android.content.pm.PackageManager.NameNotFoundException ignored){buildTag="";}
        prefs=getSharedPreferences("phantom",MODE_PRIVATE);
        android.app.ActivityManager am=getSystemService(android.app.ActivityManager.class);
        lowRamLight=am!=null && am.isLowRamDevice();
        previews.resize(Mirage.lightCacheKiB(lowRamLight));
        ru=prefs.getBoolean("ru",Locale.getDefault().getLanguage().equals("ru"));
        try {
            JSONArray a=new JSONArray(prefs.getString("marks","[]"));
            for(int i=0;i<a.length();i++) {
                String url=a.optString(i);
                if(allowed(url)) marks.add(url);
            }
        } catch(JSONException ignored) {}
        extraHosts=prefs.getString("blocked","").split("\\n");
        restore();
        if(prefs.getBoolean("releaseChecks",false))offeredUpdate=prefs.getString("updateTag","");
        if(Build.VERSION.SDK_INT>=30) getWindow().setDecorFitsSystemWindows(false);
        layout();
        handleLink(getIntent());
        if(saved==null&&motionEnabled()&&prefs.getBoolean("launch34",true)&&getIntent().getData()==null&&
           !Intent.ACTION_SEND.equals(getIntent().getAction())){
            Launch34 launch=new Launch34();stage34.addView(launch,FILL,FILL);launch.play();
        }
        if((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE)!=0
                && getIntent().getBooleanExtra("VantaPhotoQA",false)){
            open();
            Tab test=active;
            test.url="https://photo.invalid/";
            test.page=buildPage(test);
            display();
            Bitmap sample=Bitmap.createBitmap(96,96,Bitmap.Config.ARGB_8888);
            sample.eraseColor(0xff4861aa);
            java.io.ByteArrayOutputStream data=new java.io.ByteArrayOutputStream();
            sample.compress(Bitmap.CompressFormat.PNG,100,data);
            sample.recycle();
            String png=android.util.Base64.encodeToString(data.toByteArray(),android.util.Base64.NO_WRAP);
            String html="<meta name='viewport' content='width=device-width'><body style='margin:0'><img style='width:100%;height:100vh' src='data:image/png;base64,"+png+"'>";
            test.page.loadDataWithBaseURL(test.url,html,"text/html","UTF-8",null);
        }
    }

    @Override public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        if(overviewWindow!=null)overviewWindow.dismiss();
        if(wide!=(c.screenWidthDp>=600)) layout(); else tabsView();
    }
    private void layout() {leave36();clearMini();
        if(address!=null && address.hasFocus())unfocus();
        if(content!=null) content.removeAllViews();
        lastDownload=prefs.getLong("activeDownload",0);
        wide=getResources().getConfiguration().screenWidthDp>=600;
        root=row(true);
        root.setBackgroundColor(prefs.getBoolean("oled",false)?Color.BLACK:INK);
        root.setFocusableInTouchMode(true);
        if(Build.VERSION.SDK_INT>=30) root.setOnApplyWindowInsetsListener((v,i)->{
            Insets safe=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
            v.setPadding(safe.left,safe.top,safe.right,safe.bottom);
            return WindowInsets.CONSUMED;
        });
        LinearLayout top=new LightBar();
        tabHeader=top;
        top.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        top.setPadding(dp(4),dp(2),dp(4),dp(2));
        rail=new HorizontalScrollView(this);
        rightRail=new HorizontalScrollView(this);
        strip=row(false);rightStrip=row(false);
        strip.setGravity(Gravity.END|Gravity.CENTER_VERTICAL);
        rightStrip.setGravity(Gravity.START|Gravity.CENTER_VERTICAL);
        for(HorizontalScrollView side:new HorizontalScrollView[]{rail,rightRail}){
            side.setFillViewport(true);
            side.setHorizontalScrollBarEnabled(false);
            side.addView(side==rail?strip:rightStrip,WRAP,FILL);
        }
        top.addView(rail,flex());
        ImageButton mark=button(R.drawable.mark,tr("VANTA actions","Действия VANTA"),this::vantaActions);
        GradientDrawable crystal=new GradientDrawable(GradientDrawable.Orientation.TL_BR,
            new int[]{0xfff8fdff,0xffc7e6ff,0xffb3bdff});
        crystal.setCornerRadius(dp(13));
        crystal.setStroke(dp(1),0xbcf3faff);
        mark.setBackground(new android.graphics.drawable.InsetDrawable(crystal,dp(3),dp(4),dp(3),dp(4)));
        mark.setColorFilter(0xff14223d);
        mark.setOnTouchListener((v,e)->{
            if(!motionEnabled())return false;
            boolean down=e.getActionMasked()==MotionEvent.ACTION_DOWN;
            if(down||e.getActionMasked()==MotionEvent.ACTION_CANCEL||e.getActionMasked()==MotionEvent.ACTION_UP)
                v.animate().rotationY(down?-24:0).scaleX(down?.89f:1).scaleY(down?.89f:1)
                    .setDuration(duration(down?105:185)).setInterpolator(GLIDE).start();
            return false;
        });
        mark.setOnHoverListener((v,e)->{
            if(motionEnabled())v.animate().rotationY(e.getActionMasked()==MotionEvent.ACTION_HOVER_EXIT?0:15)
                .setDuration(duration(170)).start();
            return false;
        });
        mark.setPadding(dp(11),dp(11),dp(11),dp(11));
        mark.setOnLongClickListener(v->{home();return true;});
        LinearLayout.LayoutParams slotLogo=new LinearLayout.LayoutParams(dp(48),dp(48));
        slotLogo.setMargins(dp(6),0,dp(6),0);
        top.addView(mark,slotLogo);
        top.addView(rightRail,flex());
        counter=new FrameLayout(this);
        tally=text("1",13,MINT);
        tally.setTypeface(Typeface.DEFAULT_BOLD);
        tally.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        GradientDrawable edge=pill(0x00000000,7);
        edge.setStroke(Math.max(2,Math.round(dp(3)/2f)),MINT);
        tally.setBackground(edge);
        counter.addView(tally,new FrameLayout.LayoutParams(dp(25),dp(25),Gravity.CENTER));
        counter.setFocusable(true);
        counter.setBackground(softPress());
        counter.setOnClickListener(v->overview());
        counter.setOnLongClickListener(v->{feedback();switchMode();return true;});
        boolean left=prefs.getBoolean("leftTabs",false);
        if(wide)top.addView(counter,0,new LinearLayout.LayoutParams(dp(48),dp(48)));
        ImageButton plus=button(R.drawable.add,tr("New tab","Новая вкладка"),this::open);
        plus.setColorFilter(MINT);
        if(wide)top.addView(plus);
        top.setOnClickListener(v->compact(false));
        root.addView(top,FILL,dp(52));

        LinearLayout bar=row(false), nav=row(false), field=row(false);
        addressBar=bar;addressLens=field;tools=nav;chromeHidden=false;scrollTravel=0;
        if(!wide){
            GradientDrawable dock=lens(28,0xff7481a6,235);
            nav.setBackground(dock);nav.setElevation(dp(4));
        }
        int inset=wide?dp(Math.max(16,(getResources().getConfiguration().screenWidthDp-1200)/2)):dp(8);
        bar.setPadding(inset,dp(4),inset,dp(4));
        back=button(R.drawable.back,tr("Back","Назад"),this::goBack);
        next=button(R.drawable.forward,tr("Forward","Вперёд"),()->active.page.goForward());
        nav.addView(back); nav.addView(next);
        if(prefs.getBoolean("quickDownload",false)){
            TextView quick=text("↓",24,MINT);
            quick.setContentDescription(tr("Downloads","Загрузки"));
            quick.setBackground(softPress());
            quick.setOnClickListener(v->downloads());
            nav.addView(quick,dp(48),dp(48));
        }else nav.addView(button(R.drawable.book,tr("Bookmarks","Закладки"),this::bookmarks));
        star=button(R.drawable.star,tr("Bookmark","В закладки"),()->toggle(active.url));
        nav.addView(star);
        TextView menu=menuButton=text("⋯",24,WHITE);menu.setContentDescription(tr("Menu","Меню"));
        menu.setOnClickListener(v->menu());nav.addView(menu,dp(48),FILL);
        TextView language=text(ru?"EN":"RU",14,MINT);
        language.setContentDescription(tr("Switch to Russian","Перейти на английский"));
        language.setOnClickListener(v->{
            ru=!ru;
            prefs.edit().putBoolean("ru",ru).apply();
            layout();
        });
        nav.addView(language,dp(48),FILL);
        menu.setOnLongClickListener(v->{feedback();configureDock();return true;});
        menu.setBackground(softPress());language.setBackground(softPress());
        View[] buttons=new View[6];
        for(int i=0;i<buttons.length;i++)buttons[i]=nav.getChildAt(i);
        nav.removeAllViews();
        for(char key:dockOrder().toCharArray())nav.addView(buttons[key-'0']);
        if(wide)bar.addView(nav,WRAP,FILL);
        else {
            for(int j=0;j<nav.getChildCount();j++)nav.getChildAt(j).setLayoutParams(flex());
            nav.setPadding(dp(5),0,dp(5),0);
        }
        GradientDrawable glass=addressGlass=lens(17,MINT,218);
        field.setBackground(glass);field.setElevation(dp(6));
        ImageButton find=button(R.drawable.find,tr("Search","Поиск"),this::focusAddress);
        find.setColorFilter(FAINT);
        find.setOnLongClickListener(v->{if(active.secret)return false;addressActions();return true;});
        field.addView(find);
        address=new EditText(this){
            @Override public boolean onKeyPreIme(int code,KeyEvent e){
                if(hasFocus() && code==KeyEvent.KEYCODE_BACK && e.getAction()==KeyEvent.ACTION_UP && !e.isCanceled()){
                    unfocus();return true;
                }
                return super.onKeyPreIme(code,e);
            }
        };
        address.setOnKeyListener((v,code,event)->{
            if(code==KeyEvent.KEYCODE_ESCAPE){if(event.getAction()==KeyEvent.ACTION_DOWN)cancelEdit();return true;}
            return false;
        });
        address.setSaveEnabled(false);
        address.setTextColor(WHITE);
        address.setHintTextColor(0xffc2c7d1);
        address.setGravity(Gravity.CENTER_VERTICAL|Gravity.START);
        address.setHighlightColor(0x665ccdc0);
        address.setHint(wide?tr("Search or enter an address","Поиск или адрес"):tr("Search","Поиск"));
        address.setSingleLine(true);
        address.setTextSize(15);
        address.setBackground(null);
        address.setPadding(0,0,0,0);
        address.setSelectAllOnFocus(false);
        address.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_URI|InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        address.setImeOptions(EditorInfo.IME_ACTION_GO|EditorInfo.IME_FLAG_NO_EXTRACT_UI);
        address.setOnEditorActionListener((v,action,key)->{
            if(action!=EditorInfo.IME_ACTION_GO && (key==null || key.getKeyCode()!=KeyEvent.KEYCODE_ENTER)) return false;
            if(key==null || key.getAction()==KeyEvent.ACTION_DOWN) submit(v.getText().toString());
            return true;
        });
        address.setOnFocusChangeListener((v,focused)->{
            if(v!=address||refresh==null)return;
            if(focused){compact(false);beginEdit();}
            else {
                rememberDraft();
                address.setError(null);
                refresh.setContentDescription(tr("Reload or stop","Обновить или остановить"));
                sync();
            }
            glass.setStroke(dp(1),focused?MINT:0x51ffffff);
            for(Sky sky:skyViews)sky.invalidate();
        });
        address.setOnTouchListener(new View.OnTouchListener(){
            float startX,startY;
            boolean listening;
            View hint;
            Tab adjacent, origin;
            Mirage.ScreenMotion velocity;
            ArrayList<Tab> neighbors;
            private void hideHint(){
                if(hint!=null && hint.getParent() instanceof ViewGroup parent)parent.removeView(hint);
                hint=null;adjacent=null;
            }
            private void previewNeighbor(float dx){
                if(neighbors==null)neighbors=visibleTabs();
                ArrayList<Tab> list=neighbors;
                int index=list.indexOf(active)+(dx<0?1:-1);
                if(index<0||index>=list.size()){hideHint();return;}
                Tab tab=list.get(index);
                if(tab!=adjacent){
                    hideHint();
                    adjacent=tab;
                    LinearLayout chip=row(true);
                    chip.setBackground(lens(23,tab.accent,245));
                    chip.setPadding(dp(9),dp(8),dp(9),dp(8));
                    Bitmap b=tab.secret?null:previews.get(tab);
                    if(b!=null){
                        ImageView pic=new ImageView(BrowserActivity.this);
                        pic.setScaleType(ImageView.ScaleType.CENTER_CROP);
                        pic.setImageBitmap(b);chip.addView(pic,dp(190),dp(98));
                    }
                    chip.addView(text(tab.secret?tr("Private","Приватная"):tabTitle(tab),14,WHITE),dp(190),dp(34));
                    FrameLayout.LayoutParams pos=new FrameLayout.LayoutParams(WRAP,WRAP,Gravity.CENTER_HORIZONTAL|(prefs.getBoolean("addressTop",wide)?Gravity.TOP:Gravity.BOTTOM));
                    pos.setMargins(0,dp(8),0,dp(8));chip.setElevation(dp(9));
                    hint=chip;content.addView(chip,pos);
                }
                if(motionEnabled()){
                    hint.setTranslationX(-Math.copySign(Math.max(0,dp(78)-Math.abs(dx)*.82f),dx));
                    float phase=Math.min(1,Math.abs(dx)/dp(72));
                    hint.setScaleX(.91f+.09f*phase);hint.setScaleY(.91f+.09f*phase);
                    hint.setAlpha(Math.min(1,phase*1.35f));
                }
            }
            public boolean onTouch(View view,MotionEvent event){
                if(event.getActionMasked()==MotionEvent.ACTION_DOWN){
                    hideHint();
                    startX=event.getRawX();startY=event.getRawY();listening=!address.hasFocus();neighbors=null;
                    origin=active;
                    velocity=listening ? new Mirage.ScreenMotion(startX,startY,event.getEventTime()):null;
                    if(listening)return true;
                }
                if(!listening)return false;
                if(event.getActionMasked()==MotionEvent.ACTION_CANCEL || event.getActionMasked()==MotionEvent.ACTION_POINTER_DOWN || active!=origin || address.hasFocus()){
                    hideHint();listening=false;neighbors=null;velocity=null;origin=null;return true;
                }
                velocity.sample(event.getRawX(),event.getRawY(),event.getEventTime());
                if(event.getActionMasked()==MotionEvent.ACTION_MOVE){
                    float dx=event.getRawX()-startX;
                    if(Math.abs(dx)>Math.max(dp(15),1.5f*Math.abs(event.getRawY()-startY)))previewNeighbor(dx);
                    else hideHint();
                }
                if(event.getActionMasked()==MotionEvent.ACTION_CANCEL||event.getActionMasked()==MotionEvent.ACTION_UP)hideHint();
                if(listening && event.getActionMasked()==MotionEvent.ACTION_UP){
                    listening=false;neighbors=null;origin=null;
                    float speed=velocity.vx;velocity=null;
                    float dx=event.getRawX()-startX; if(startY-event.getRawY()>Math.max(dp(44),Math.abs(dx)*1.3f)){unfocus();overview();return true;}
                    int step=Mirage.addressStep(dx,event.getRawY()-startY,speed,getResources().getDisplayMetrics().density);
                    if(step!=0){
                        unfocus();switchBy(step);return true;
                    }
                    if(Math.hypot(dx,event.getRawY()-startY)<dp(15)){view.performClick();focusAddress();}
                }
                return true;
            }
        });
        field.addView(address,flex());
        refresh=button(R.drawable.reload,tr("Reload or stop","Обновить или остановить"),()->{
            if(address.hasFocus()){cancelEdit();return;}
            if(active.loading && active.page!=null) { active.page.stopLoading(); active.loading=false; sync(); }
            else if(active.failed) visit(active.url);
            else if(active.page!=null)active.page.reload();
        });
        field.addView(refresh);
        if(!wide){
            plus.setBackground(lens(25,MINT,195));
            counter.setBackground(lens(25,MINT,195));
            plus.setOnLongClickListener(v->{home();return true;});
            bar.addView(left?counter:plus,dp(46),dp(46));
            LinearLayout.LayoutParams slot=flex();slot.setMargins(dp(7),0,dp(7),0);
            bar.addView(field,slot);
            bar.addView(left?plus:counter,dp(46),dp(46));
        }else bar.addView(field,flex());

        progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);
        island=new MediaChip();island.setBackground(pill(PANEL,18));island.setPadding(dp(18),0,dp(18),0);
        island.setVisibility(View.GONE);root.addView(island,WRAP,dp(36));
        root.addView(progress,FILL,dp(2));
        content=new FrameLayout(this);
        root.addView(content,new LinearLayout.LayoutParams(FILL,0,1f));
        if(prefs.getBoolean("addressTop",wide))root.addView(bar,1,new LinearLayout.LayoutParams(FILL,dp(56)));else root.addView(bar,FILL,dp(56));
        if(!wide){
            LinearLayout.LayoutParams slot=new LinearLayout.LayoutParams(FILL,dp(52));
            slot.setMargins(dp(8),dp(2),dp(8),dp(6));root.addView(nav,slot);
        }
        stage34=new FrameLayout(this);wallpaper34=null;
        stage34.addView(root,FILL,FILL);setContentView(stage34);
        root.requestFocus();
        display();
    }

    // A draft belongs to this tab and only lives in RAM. The collapsed field
    // always displays the actual URL so an unfinished edit cannot mask a redirect.
    private void beginEdit(){
        Tab tab=active;
        if(tab.draft!=null){
            address.setText(tab.draft);
            address.setSelection(Math.min(tab.draftStart,tab.draft.length()),Math.min(tab.draftEnd,tab.draft.length()));
        }else address.selectAll();
        refresh.setImageResource(R.drawable.close);
        refresh.setContentDescription(tr("Cancel editing","Отменить ввод"));
        enabled(refresh,true);
    }
    private void rememberDraft(){
        if(address==null||active==null)return;
        String input=address.getText().toString();
        active.draft=input.isEmpty()||input.equals(active.url)?null:input;
        active.draftStart=Math.max(0,address.getSelectionStart());
        active.draftEnd=Math.max(0,address.getSelectionEnd());
    }
    private void cancelEdit(){
        unfocus();
        active.draft=null;
    }
    private void focusAddress() {
        if(address.hasFocus())address.selectAll();
        else address.requestFocus();
        getSystemService(InputMethodManager.class).showSoftInput(address,InputMethodManager.SHOW_IMPLICIT);
    }
    private void unfocus() {
        root.requestFocus();
        getSystemService(InputMethodManager.class).hideSoftInputFromWindow(root.getWindowToken(),0);
    }
    private String caption(Tab tab) {
        if(tab.compactLight){
            String name=tabTitle(tab);
            if(tab.secret)return "◈";
            if(tab.pinned)return "◆";
            return name==null||name.isEmpty()||tab.url.isEmpty()?"＋":name.substring(0,name.offsetByCodePoints(0,1)).toUpperCase(Locale.ROOT);
        }
        return (tab.pinned?"◆  ":"")+(tab.secret?"◈  ":"")+(tab.group.isEmpty()?"":tab.group+"  /  ")+tabTitle(tab);
    }
    private String tabTitle(Tab tab){
        if(!tab.title.isEmpty()) return tab.title;
        if(!tab.url.isEmpty()) return Uri.parse(tab.url).getHost();
        return tr("New tab","Новая вкладка");
    }
    private TextView tally;
    private FrameLayout counter;
    private ArrayList<Tab> visibleTabs(){
        ArrayList<Tab> visible=new ArrayList<>();
        for(Tab t:tabs)if(t.secret==active.secret)visible.add(t);
        return visible;
    }
    private void updateCount(int count){
        String value=count>99?"99+":Integer.toString(count);
        if(!TextUtils.equals(value,tally.getText()) && !eco() && android.animation.ValueAnimator.areAnimatorsEnabled()){
            tally.animate().cancel();tally.setScaleX(.83f);tally.setScaleY(.83f);
            tally.animate().scaleX(1).scaleY(1).setDuration(210).setInterpolator(new android.view.animation.DecelerateInterpolator()).start();
        }
        tally.setText(value);
        tally.setTextSize(count>99?11:13);
        tally.setTextColor(active.secret?0xffe6c6ff:MINT);
        if(!wide)counter.setBackground(lens(25,active.secret?0xffcd80f7:MINT,active.secret?255:195));
        counter.setContentDescription(tr("All tabs","Все вкладки")+", "+count+(active.secret?tr(", Private",", Приватные"):""));
    }
    // Only the visible WebView is sampled. Never render private tabs into a bitmap.
    private boolean lowRamLight;
    private final android.util.LruCache<Tab,Bitmap> previews=new android.util.LruCache<Tab,Bitmap>(Mirage.lightCacheKiB(false)){
        @Override protected int sizeOf(Tab tab,Bitmap bitmap){
            return (bitmap.getAllocationByteCount()+1023)/1024;
        }
    };
    private void capture(Tab tab){
        WebView web=tab.page;
        if(tab.secret || tab.failed || web==null || !web.isShown() || web.getWidth()<1 || web.getHeight()<1)return;
        long now=SystemClock.elapsedRealtime();
        if(now-tab.lastPreview<400&&previews.get(tab)!=null)return;
        float scale=Math.min(1f,(float)Mirage.lightWidth(lowRamLight||eco(),wide)/web.getWidth());
        int w=Math.round(scale*web.getWidth()),h=Math.min(Math.round(scale*web.getHeight()),Math.round(w*1.4f));
        if(w<1 || h<1)return;
        try{
            Bitmap image=Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888);
            Canvas canvas=new Canvas(image);
            canvas.scale(scale,scale);
            canvas.translate(-web.getScrollX(),-web.getScrollY());
            web.draw(canvas);
            previews.put(tab,image);tab.lastPreview=now;
        }catch(OutOfMemoryError lowMemory){previews.evictAll();}
        catch(RuntimeException unsupportedSurface){previews.remove(tab);}
    }
    private final ArrayList<Tab> closed=new ArrayList<>();
    private final Handler timer=new Handler(Looper.getMainLooper());
    private LinearLayout addressBar,tools,addressLens;
    private Dialog overviewWindow;
    private volatile String[] extraHosts=new String[0];
    private final BroadcastReceiver power35=new BroadcastReceiver(){
        @Override public void onReceive(Context context,Intent intent){
            if(!PowerManager.ACTION_POWER_SAVE_MODE_CHANGED.equals(intent.getAction()))return;
            rate();for(Sky sky:skyViews)sky.invalidate();
            restartIsland();
        }
    };
    private boolean eco(){
        return prefs.getBoolean("eco",false) || getSystemService(PowerManager.class).isPowerSaveMode();
    }
    private void feedback(){
        if(prefs.getBoolean("touch",true))root.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
    }
    private void rate(){
        if(Build.VERSION.SDK_INT<30)return;
        WindowManager.LayoutParams params=getWindow().getAttributes();
        float fps=0;
        Display display=getWindow().getDecorView().getDisplay();
        if(display!=null){
            for(float speed:display.getSupportedRefreshRates())
                if(speed<=(eco()?60.1f:144.1f))fps=Math.max(fps,speed);
        }
        params.preferredRefreshRate=fps;
        getWindow().setAttributes(params);
    }
    private boolean chromeHidden;
    private int scrollTravel;
    private boolean motionEnabled(){
        return prefs.getBoolean("motion37",true) && !eco() && android.animation.ValueAnimator.areAnimatorsEnabled();
    }
    private static final android.view.animation.PathInterpolator GLIDE=
        new android.view.animation.PathInterpolator(.22f,.80f,.24f,1f);
    private void compact(boolean hide){
        if(addressBar==null || (hide && address.hasFocus()) || chromeHidden==hide)return;
        chromeHidden=hide;
        int ms=duration(hide?160:205);
        // Keep the address visible and the editable field at full size.
        // The WebView is resized once per transition rather than once per frame.
        addressLens.animate().cancel();
        float scale=hide && !address.hasFocus() ? (wide?.985f:.96f) : 1f;
        addressLens.animate().scaleX(scale).scaleY(scale).setDuration(ms).setInterpolator(GLIDE).start();
        if(wide)return;
        tabHeader.setVisibility(hide?View.GONE:View.VISIBLE);
        View dock=tools,bar=addressBar;
        float travel=tools.getHeight()>0?tools.getHeight():dp(60);
        boolean bottom=!prefs.getBoolean("addressTop",false);
        dock.animate().cancel();bar.animate().cancel();
        if(dock.getVisibility()==View.GONE){
            dock.setVisibility(View.VISIBLE);
            if(bottom)bar.setTranslationY(travel);
        }
        bar.setElevation(dp(6));
        if(bottom)bar.animate().translationY(hide?travel:0).setDuration(ms).setInterpolator(GLIDE).start();
        dock.animate().alpha(hide?0:1).translationY(hide?travel:0)
            .setInterpolator(GLIDE).setDuration(ms).withEndAction(()->{
                if(dock!=tools || !hide || !chromeHidden)return;
                bar.animate().cancel();bar.setTranslationY(0);
                dock.setVisibility(View.GONE);
            }).start();
    }
    private void switchBy(int delta){
        ArrayList<Tab> list=visibleTabs();
        int i=list.indexOf(active)+delta;
        if(i>=0 && i<list.size())switchTo(list.get(i));
    }
    private void pin(Tab tab){
        if(!tabs.remove(tab))return;
        tab.pinned=!tab.pinned;
        int n=0;
        while(n<tabs.size() && tabs.get(n).pinned)n++;
        tabs.add(n,tab);feedback();tabsView();save();
    }
    private void reopen(){
        if(active.secret || closed.isEmpty())return;
        Tab restored=closed.remove(closed.size()-1);
        tabs.add(restored);
        if(restored.pinned){restored.pinned=false;pin(restored);}
        switchTo(restored);
    }
    private void closeAll(Dialog dialog){
        boolean secret=active.secret;
        new AlertDialog.Builder(this).setTitle(tr("Close every tab in this mode?","Закрыть все вкладки в этом режиме?"))
                .setNegativeButton(android.R.string.cancel,null)
                .setPositiveButton(tr("Close all","Закрыть все"),(d,n)->{
                    if(secret!=active.secret)return;
                    dialog.dismiss();
                    for(Tab t:visibleTabs())if(t!=active)close(t);
                    close(active);
                }).show();
    }
    private boolean eligible35(Tab t){
        return t.page!=null&&t!=active&&!flow36.contains(t)&&!t.secret&&!t.pinned&&!t.failed&&!t.loading
            &&!t.media35&&t.draft==null&&lastDownload==0;
    }
    private long idle41(){
        return prefs.getBoolean("gaming41",false)?30000L:eco()?60000L:300000L;
    }
    private int limit41(){
        int n=prefs.getInt("limit41",0);
        return (n==2||n==4||n==8)?n:0;
    }
    private boolean overflow41(Tab tab){
        int n=limit41();
        if(n==0)return false;
        int newer=0;
        for(Tab item:tabs)if(eligible35(item)&&item.idleSince>tab.idleSince&&++newer>=n)return true;
        return false;
    }
    private void powerPanel35(){
        if(active.secret)return;
        LinearLayout body=row(true);body.setGravity(Gravity.START);
        body.setPadding(dp(18),dp(8),dp(18),dp(8));
        boolean manual=prefs.getBoolean("eco",false);
        boolean system=getSystemService(PowerManager.class).isPowerSaveMode();
        int loaded=0,held=0;
        for(Tab tab:tabs)if(!tab.secret&&tab!=active&&tab.page!=null){loaded++;if(!eligible35(tab))held++;}
        body.addView(timeText(system?tr("Android power saver","Экономия заряда Android"):manual?
            tr("Eco is on","Eco включён"):tr("Normal mode","Обычный режим"),18,MINT),FILL,WRAP);
        boolean game=prefs.getBoolean("gaming41",false);
        body.addView(timeText(tr("Idle check after ","Проверка простоя через ")+(idle41()/1000)+tr(" s"," с"),16,WHITE),FILL,WRAP);
        body.addView(timeText(tr("Background pages","Фоновые страницы")+"  ·  "+loaded+"\n"+
            tr("Excluded before page check","Исключены до проверки страницы")+"  ·  "+held,15,WHITE),FILL,WRAP);
        body.addView(timeText(tr("Keep pinned tabs, drafts and media. Check forms and frames before unloading. Pause unloading during a system download.",
            "Закреплённые вкладки, черновики и медиа защищены. Перед выгрузкой проверяем формы и фреймы. Во время системной загрузки выгрузка приостанавливается."),14,0xffc7cfdf),FILL,WRAP);
        ScrollView scroll=new ScrollView(this);scroll.addView(body);
        AlertDialog dialog=showMenu(new AlertDialog.Builder(this).setTitle("Smart Sleep  ·  Eco").setView(scroll).setNegativeButton(tr("Done","Готово"),null));
        body.addView(new Space(this),FILL,dp(8));
        body.addView(chip34("Gaming Boost  ·  "+(game?tr("On","Вкл"):tr("Off","Выкл")),game,()->{
            if(active.secret)return;
            prefs.edit().putBoolean("gaming41",!game).apply();
            dialog.dismiss();powerPanel35();
        }),FILL,dp(46));
        body.addView(timeText(tr("Recent background pages","Недавние фоновые страницы"),14,WHITE),FILL,WRAP);
        LinearLayout limits=row(false);
        for(int n:new int[]{0,2,4,8}){
            String value=n==0?tr("Off","Выкл"):""+n;
            TextView button=chip34(value,limit41()==n,()->{
                if(active.secret)return;
                prefs.edit().putInt("limit41",n).apply();dialog.dismiss();powerPanel35();
            });
            button.setContentDescription("VANTA · "+value);
            LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,dp(42),1);lp.setMargins(dp(2),0,dp(2),0);limits.addView(button,lp);
        }
        body.addView(limits,FILL,WRAP);
        body.addView(timeText(tr("Older pages are checked after 30 s. Protected pages stay open.","Более старые страницы проверяются через 30 с. Защищённые остаются открытыми."),13,FAINT),FILL,WRAP);
        TextView net=timeText(tr("Current page · No data","Текущая страница · Нет данных"),14,MINT);
        body.addView(net,FILL,WRAP);
        WebView page=active.page;
        if(page!=null && !active.url.isEmpty())page.evaluateJavascript("(()=>{try{let n=0;for(const k of ['navigation','resource'])for(const x of performance.getEntriesByType(k).slice(-2000))if(Number.isSafeInteger(x.transferSize)&&x.transferSize>0)n+=x.transferSize;return Math.min(n,1099511627776)}catch{return null}})()",raw->{
            if(!dialog.isShowing()||active.secret||active.page!=page)return;
            try{
                long count=Long.parseLong(raw);
                if(count>=0&&count<=1099511627776L)net.setText(tr("Page · received ≈ ","Страница · получено ≈ ")+android.text.format.Formatter.formatFileSize(this,count));
            }catch(NumberFormatException ignored){}
        });
        body.addView(new Space(this),FILL,dp(8));
        body.addView(chip34(manual?tr("Use system setting","Как в системе"):tr("Always use Eco","Всегда включать Eco"),true,()->{
            if(active.secret)return;
            prefs.edit().putBoolean("eco",!manual).apply();rate();
            for(Sky sky:skyViews)sky.invalidate();
            dialog.dismiss();powerPanel35();
        }),FILL,dp(46));
    }
    private void trimPages(boolean force){
        if(force)previews.evictAll();
        long threshold=idle41();
        for(Tab tab:tabs){
            WebView web=tab.page;
            if(!eligible35(tab))continue;
            if(!force && SystemClock.elapsedRealtime()-tab.idleSince<(overflow41(tab)?30000L:threshold))continue;
            String before=tab.url;
            web.evaluateJavascript("document.designMode!=='on'&&!document.querySelector('input:not([type=hidden]),textarea,select,[contenteditable]:not([contenteditable=false]),iframe,video,audio')",value->{
                if("true".equals(value)&&tab.page==web&&eligible35(tab)&&before.equals(tab.url)&&tabs.contains(tab)){
                    tab.scrollY=web.getScrollY();
                    dispose(tab);
                }
            });
        }
    }
    private final Runnable cleanup=new Runnable(){
        public void run(){
            if(isStopped||isDestroyed())return;
            trimPages(false);
            if(hasWindowFocus())checkUpdate(false);
            timer.postDelayed(this,30000);
        }
    };
    @Override public void onTrimMemory(int level){
        super.onTrimMemory(level);
        if(level>=TRIM_MEMORY_RUNNING_LOW)trimPages(true);
    }
    private void authenticate(Runnable approved){
        if(Build.VERSION.SDK_INT<28){flash(tr("Requires Android 9 or later","Нужен Android 9 или новее"));return;}
        new android.hardware.biometrics.BiometricPrompt.Builder(this)
            .setTitle(tr("VANTA · Private tabs","VANTA · Приватные вкладки"))
            .setNegativeButton(getString(android.R.string.cancel),getMainExecutor(),(d,i)->{})
            .build().authenticate(new CancellationSignal(),getMainExecutor(),
                new android.hardware.biometrics.BiometricPrompt.AuthenticationCallback(){
                    public void onAuthenticationSucceeded(android.hardware.biometrics.BiometricPrompt.AuthenticationResult result){
                        if(!isFinishing() && !isDestroyed() && !isStopped)approved.run();
                    }
                    public void onAuthenticationError(int code,CharSequence error){flash(error.toString());}
                });
    }
    private boolean isStopped;
    @Override protected void onStop(){
        hideLightPreview();
        isStopped=true;if(vault!=null)vault.lock();
        timer.removeCallbacks(reflectAfter37);
        if(tint37!=null)tint37.cancel();
        content.animate().cancel();content.setAlpha(1);content.setTranslationY(0);
        if(active.secret && movie!=null)movie.dismiss();
        if(active.secret && prefs.getBoolean("bio",false)){
            if(overviewWindow!=null)overviewWindow.dismiss();
            if(privatePopup!=null)privatePopup.dismiss();
            switchModeNow();
        }
        super.onStop();
    }
    private AlertDialog privatePopup;
    private AlertDialog showMenu(AlertDialog.Builder builder){
        AlertDialog dialog=builder.create();
        if(active.secret){
            dialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            privatePopup=dialog;
        }
        dialog.getWindow().setBackgroundDrawable(new android.graphics.drawable.InsetDrawable(
            lens(24,0xff64708c,249),dp(10)));
        dialog.show();
        View pane=dialog.getWindow().getDecorView();
        if(motionEnabled()){
            pane.setAlpha(.64f);pane.setTranslationY(dp(10));
            pane.setScaleX(.97f);pane.setScaleY(.97f);
            pane.animate().scaleX(1).scaleY(1).alpha(1).translationY(0).setDuration(duration(178)).setInterpolator(GLIDE).start();
        }
        return dialog;
    }
    private void reader(){
        Tab tab=active;
        if(tab.page==null || tab.failed){flash(tr("Open a page first","Откройте страницу"));return;}
        String url=tab.url;
        tab.page.evaluateJavascript("((document.querySelector('article,main') || document.body)?.innerText || '').slice(0,200000)",result->{
            if(tab!=active || !url.equals(tab.url) || isStopped)return;
            String body="";
            try{body=new JSONArray("["+result+"]").optString(0,"");}catch(JSONException ignored){}
            if(body.trim().isEmpty() || body.equals("null")){flash(tr("No readable text","Нет текста для чтения"));return;}
            showArticle(tabTitle(tab),body,null);
        });
    }
    private void showArticle(String title,String body,String key){
        TextView label=new TextView(this);
        label.setText(body);label.setTextIsSelectable(true);label.setTextColor(WHITE);
        label.setTypeface(Typeface.SERIF);label.setTextSize(19);label.setLineSpacing(dp(5),1f);
        label.setPadding(dp(23),dp(16),dp(23),dp(24));
        ScrollView reader=new ScrollView(this);reader.setBackgroundColor(INK);reader.addView(label,FILL,WRAP);
        AlertDialog.Builder b=new AlertDialog.Builder(this).setTitle(title).setView(reader).setPositiveButton(tr("Done","Готово"),null);
        if(!active.secret){
            if(key==null)b.setNeutralButton(tr("Save offline","Сохранить"),(d,i)->{
                String id="article-"+java.util.UUID.randomUUID();
                try(java.io.OutputStream out=openFileOutput(id,MODE_PRIVATE)){
                    out.write(body.getBytes(java.nio.charset.StandardCharsets.UTF_8));
                    getSharedPreferences("reading",MODE_PRIVATE).edit().putString(id,title).apply();
                    flash(tr("Saved offline","Сохранено"));
                }catch(java.io.IOException e){flash(tr("Could not save","Ошибка сохранения"));}
            });
            else b.setNeutralButton(tr("Delete","Удалить"),(d,i)->{
                deleteFile(key);getSharedPreferences("reading",MODE_PRIVATE).edit().remove(key).apply();
            });
        }
        showMenu(b);
    }
    private void offline(){
        SharedPreferences store=getSharedPreferences("reading",MODE_PRIVATE);
        String[] keys=store.getAll().keySet().toArray(new String[0]);
        if(keys.length==0){flash(tr("No saved articles","Нет сохранённых статей"));return;}
        String[] names=new String[keys.length];
        for(int i=0;i<keys.length;i++)names[i]=store.getString(keys[i],"");
        new AlertDialog.Builder(this).setTitle(tr("Offline reading","Без интернета")).setItems(names,(d,i)->{
            try(java.io.InputStream in=openFileInput(keys[i]);java.util.Scanner scanner=new java.util.Scanner(in,"UTF-8")){
                showArticle(names[i],scanner.useDelimiter("\\A").next(),keys[i]);
            }catch(Exception e){flash(tr("Cannot open article","Ошибка чтения"));}
        }).show();
    }
    private void domains(){
        EditText list=new EditText(this);
        list.setText(prefs.getString("blocked",""));list.setHint("ads.example.org");list.setMinLines(4);
        new AlertDialog.Builder(this).setTitle(tr("Blocked hosts","Заблокированные домены"))
            .setMessage(tr("One domain per line. Reload the page after applying.","По домену в строке. После применения обновите страницу."))
            .setView(list).setNegativeButton(android.R.string.cancel,null)
            .setPositiveButton(android.R.string.ok,(d,i)->{
                ArrayList<String> valid=new ArrayList<>();
                for(String h:list.getText().toString().toLowerCase(Locale.ROOT).split("[,\\s]+"))
                    if(valid.size()<128 && h.length()<=160 && h.matches("[a-z0-9-]+(\\.[a-z0-9-]+)+"))valid.add(h);
                extraHosts=valid.toArray(new String[0]);
                prefs.edit().putString("blocked",TextUtils.join("\n",valid)).apply();
            }).show();
    }
    private final PhotoSave photos=new PhotoSave(this);
    private void photoMenu(String src,String link){
        if(isDestroyed()||isFinishing()||active.secret)return;
        AlertDialog.Builder b=new AlertDialog.Builder(this).setTitle(tr("Image","Изображение"))
            .setPositiveButton(tr("Save image","Сохранить изображение"),(d,i)->photos.save(src))
            .setNegativeButton(android.R.string.cancel,null);
        if(allowed(link))b.setNeutralButton("Flow",(d,i)->preview(link));
        showMenu(b);
    }
    private EclipseVault vault;
    private GradientDrawable addressGlass;
    private MediaChip island;
    private long gameEnd,lastDownload;
    private WebView mini;
    private final java.util.concurrent.atomic.AtomicInteger hits=new java.util.concurrent.atomic.AtomicInteger();
    private WebResourceResponse intercept(Tab tab){
        if(!tab.secret)hits.incrementAndGet();
        return new WebResourceResponse("text/plain","utf-8",new java.io.ByteArrayInputStream(new byte[0]));
    }
    private String reflectionCode37;
    private final Runnable reflectAfter37=()->{
        if(active!=null&&active.page!=null&&active.page.isShown()&&!active.loading&&!eco())
            reflect36(active,active.page,active.url);
    };
    private void reflect36(Tab tab,WebView web,String address){
        if(tab!=active||tab.secret||isStopped||tab.failed||web!=tab.page||!allowed(address)||focusCover36||
            !prefs.getBoolean("reflect37",true))return;
        if(reflectionCode37==null){
            try(java.io.InputStream in=getAssets().open("reflection37.js");java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream()){
                byte[] buf=new byte[4096];
                for(int n;(n=in.read(buf))!=-1;)out.write(buf,0,n);
                reflectionCode37=out.toString("UTF-8");
            }catch(java.io.IOException missing){reflectionCode37="''";}
        }
        web.evaluateJavascript(reflectionCode37,raw->{
            if(isDestroyed()||isStopped||tab!=active||tab.secret||tab.page!=web||!address.equals(tab.url)||
                !address.equals(web.getUrl())||!prefs.getBoolean("reflect37",true))return;
            int color=Actions35.accent36(raw,MINT);
            if(tab.accent==color)return;
            tab.accent=color;if(active==tab)updateGlass();
        });
    }
    private android.animation.ValueAnimator tint37;
    private int currentTint37=MINT, targetTint37=MINT;
    private int accent37(){return active.secret||!prefs.getBoolean("reflect37",true)?MINT:active.accent;}
    private void updateGlass(){
        int accent=accent37();
        if(tabBeam!=null)paintTabAccent();
        int opacity=prefs.getBoolean("oled",false)?255:finishIndex()==3?210:255-prefs.getInt("glass",72);
        // Use the luminance already measured while decoding. No per-frame reads.
        if (!prefs.getBoolean("oled",false) && active.url.isEmpty() && wallLoaded >= 0 && finishIndex()==3)
            opacity=Math.min(250,opacity+Math.max(0,wallLight-90)/3);
        if(tint37!=null && (targetTint37!=accent||!motionEnabled()||active.secret))tint37.cancel();
        if(currentTint37!=accent && motionEnabled() && !active.secret){
            if(tint37==null||!tint37.isRunning()){
                targetTint37=accent;
                int alpha=opacity;
                tint37=android.animation.ValueAnimator.ofArgb(currentTint37,accent);
                tint37.addUpdateListener(a->{currentTint37=(int)a.getAnimatedValue();tintLens(addressGlass,currentTint37,alpha);});
                tint37.setDuration(ms37()).start();
            }
        }else tintLens(addressGlass,currentTint37=accent,opacity);
        addressGlass.setStroke(dp(1),address.hasFocus()?(active.secret?0xffd0acff:accent):finishIndex()==3?0x7dc7e7ff:0x51ffffff);
        addressLens.setElevation(dp(address.hasFocus()?9:4));
    }
    private void advanced(){
        String site=EclipseVault.site(active.url),key="except:"+site;
        String[] items={tr("Transparency","Прозрачность"),"OLED  "+(prefs.getBoolean("oled",false)?"✓":""),
            tr("Reject optional cookies","Отклонять необязательные cookies")+(prefs.getBoolean("cookies",false)?"  ✓":""),
            gameEnd>0?tr("Stop timer","Сбросить таймер"):tr("Game timer · 25 min","Игровой таймер · 25 мин"),
            tr("Preferences","Настройки"),"Vault","Flow · "+tr("Preview","Мини-окно"),"Shield · "+site+(prefs.getBoolean(key,false)?"":"  ✓")};
        showMenu(new AlertDialog.Builder(this).setTitle("Glass  /  "+hits.get()+tr(" blocked"," заблокировано"))
            .setItems(java.util.Arrays.copyOf(items,active.secret||site.isEmpty()?5:8),(dlg,i)->{
                if(i==0){
                    SeekBar slider=new SeekBar(this);slider.setMax(95);slider.setProgress(prefs.getInt("glass",72));
                    new AlertDialog.Builder(this).setTitle(items[0]).setView(slider).setPositiveButton(android.R.string.ok,(d,n)->{
                        prefs.edit().putInt("glass",slider.getProgress()).apply();layout();
                    }).show();
                }else if(i==1||i==2||i==7){
                    String k=i==1?"oled":i==2?"cookies":key;
                    prefs.edit().putBoolean(k,!prefs.getBoolean(k,false)).apply();
                    if(i==1){root.setBackgroundColor(prefs.getBoolean(k,false)?Color.BLACK:INK);display();}
                    else if(active.page!=null)active.page.reload();
                }else if(i==3){gameEnd=gameEnd==0?SystemClock.elapsedRealtime()+1500000:0;restartIsland();}
                else if(i==4)preferences();
                else if(i==5 && active.page!=null){vault=new EclipseVault(this,ru,active.page);vault.open();}
                else if(i==6)preview(active.url);
            }));
    }
    // Flow reparents each tab's WebView. A split must not fork a page's history.
    private final ArrayList<Tab> flow36=new ArrayList<>();
    private boolean focusCover36;
    private boolean daily36(){
        if(!prefs.getBoolean("focusDaily36",false))return false;
        int now=java.time.LocalTime.now().toSecondOfDay()/60;
        return Actions35.period36(prefs.getInt("focusFrom36",540),prefs.getInt("focusTo36",600),now);
    }
    private boolean barred36(String url){
        return (prefs.getLong("focusEnd36",0)>System.currentTimeMillis()||daily36())
            &&Actions35.blocked36(url,prefs.getString("focusSites36",""));
    }
    private void end36(){
        prefs.edit().putLong("focusEnd36",0).putBoolean("focusDaily36",false).apply();
        tick36.run();
    }
    private final Runnable tick36=new Runnable(){
        public void run(){
            timer.removeCallbacks(this);
            if(isStopped||isDestroyed()||active==null)return;
            boolean changed=focusCover36!=barred36(active.url);
            for(Tab t:flow36)if(barred36(t.url))changed=true;
            if(mini!=null&&barred36(mini.getUrl()))clearMini();
            if(changed)display();
            long now=System.currentTimeMillis(),ms=prefs.getLong("focusEnd36",0)-now;
            boolean daily=prefs.getBoolean("focusDaily36",false);
            if(daily||ms>0)timer.postDelayed(this,Math.max(100,Math.min(ms>0?ms:60000,60000-now%60000)));
        }
    };
    private String stamp36(int minutes){return String.format(Locale.ROOT,"%02d:%02d",minutes/60,minutes%60);}
    private void focusMenu36(){
        if(active.secret)return;
        LinearLayout card=row(true);card.setPadding(dp(20),dp(15),dp(20),dp(10));
        AlertDialog[] dlg=new AlertDialog[1];
        long left=prefs.getLong("focusEnd36",0)-System.currentTimeMillis();
        TextView title=text(tr("Focus","Фокус"),24,WHITE);title.setTypeface(Typeface.DEFAULT_BOLD);
        card.addView(title,FILL,dp(45));
        card.addView(text(left>0?tr("Timer · ","Таймер · ")+((left+59999)/60000)+tr(" min"," мин"):
            daily36()?tr("Scheduled","По расписанию"):tr("Sites and subdomains, separated by spaces","Сайты и поддомены через пробел"),13,MINT),FILL,dp(38));
        EditText sites=new EditText(this);
        sites.setContentDescription(tr("Sites","Сайты"));sites.setHint("example.org");sites.setTextSize(15);sites.setTextColor(WHITE);
        sites.setText(prefs.getString("focusSites36",Actions35.domains36(active.url)));sites.setMaxLines(3);
        card.addView(sites,FILL,WRAP);
        CheckBox daily=new CheckBox(this);daily.setText(tr("Every day","Каждый день"));daily.setTextColor(WHITE);
        daily.setChecked(prefs.getBoolean("focusDaily36",false));card.addView(daily,FILL,dp(44));
        int[] hours={prefs.getInt("focusFrom36",540),prefs.getInt("focusTo36",600)};
        LinearLayout times=row(false);
        for(int i=0;i<2;i++){
            int ix=i;
            TextView part=text(stamp36(hours[i]),17,MINT);part.setBackground(pill(0x20bbccff,14));
            part.setContentDescription(tr(ix==0?"From":"Until",ix==0?"Начало":"Конец"));
            part.setOnClickListener(v->new TimePickerDialog(this,(view,h,m)->{
                hours[ix]=60*h+m;part.setText(stamp36(hours[ix]));
            },hours[ix]/60,hours[ix]%60,true).show());
            if(i==1)times.addView(text("–",16,MINT),dp(32),FILL);
            times.addView(part,flex());
        }
        card.addView(times,FILL,dp(46));
        CheckBox cinema=new CheckBox(this);cinema.setText(tr("Cinema · hide controls on scroll","Cinema · скрывать панели"));cinema.setTextColor(WHITE);
        cinema.setChecked(prefs.getBoolean("cinema36",true));card.addView(cinema,FILL,dp(48));
        java.util.function.IntConsumer start=minutes->{
            String names=Actions35.domains36(sites.getText().toString());
            if(names.isEmpty()&&(daily.isChecked()||minutes>0||left>0)){sites.setError(tr("Enter a domain","Введите домен"));return;}
            if(daily.isChecked()&&hours[0]==hours[1]){flash(tr("Choose different times","Задайте разные часы"));return;}
            SharedPreferences.Editor e=prefs.edit().putString("focusSites36",names).putBoolean("focusDaily36",daily.isChecked())
                .putBoolean("cinema36",cinema.isChecked()).putInt("focusFrom36",hours[0]).putInt("focusTo36",hours[1]);
            if(minutes>0)e.putLong("focusEnd36",System.currentTimeMillis()+minutes*60000L);
            e.apply();dlg[0].dismiss();compact(false);tick36.run();
        };
        LinearLayout buttons=row(false);
        for(int n:new int[]{15,25,45}){
            if(buttons.getChildCount()>0)buttons.addView(new Space(this),dp(6),1);
            buttons.addView(chip34(n+tr(" min"," мин"),n==25,()->start.accept(n)),flex());
        }
        card.addView(buttons,FILL,dp(46));card.addView(new Space(this),1,dp(10));
        card.addView(chip34(tr("Save settings","Сохранить настройки"),false,()->start.accept(0)),FILL,dp(46));
        if(left>0||daily36())card.addView(chip34(tr("Stop all","Остановить всё"),false,()->{dlg[0].dismiss();end36();}),FILL,dp(46));
        ScrollView body=new ScrollView(this);body.addView(card);
        dlg[0]=showMenu(new AlertDialog.Builder(this).setView(body).setNegativeButton(android.R.string.cancel,null));
    }
    private boolean ready36(Tab t){return t!=null&&!t.secret&&!t.failed&&tabs.contains(t)&&allowed(t.url)&&!barred36(t.url);}
    private void leave36(){
        if(flow36.isEmpty())return;
        for(Tab t:flow36)if(t.page!=null){
            if(t.page.getParent() instanceof ViewGroup)((ViewGroup)t.page.getParent()).removeView(t.page);
            if(t!=active){t.idleSince=SystemClock.elapsedRealtime();t.page.onPause();}
        }
        flow36.clear();
        content.removeAllViews();
    }
    private int ratio36(String key){return Math.max(30,Math.min(70,prefs.getInt(key,50)));}
    private int ms37(){return Math.max(110,Math.min(560,prefs.getInt("ms37",220)));}
    private int size37(){return Math.max(0,Math.min(2,prefs.getInt("size37",1)));}
    private boolean bounce37(){return motionEnabled()&&prefs.getBoolean("spring37",true);}
    private android.view.animation.Interpolator spring37(){
        return new android.view.animation.OvershootInterpolator(ms37()<200?.4f:ms37()>300?2.45f:1.28f);
    }
    private void pop37(View item){
        item.animate().cancel();item.setScaleX(1);item.setScaleY(1);
        if(!bounce37())return;
        item.setScaleX(.88f);item.setScaleY(.88f);
        item.animate().scaleX(1).scaleY(1).setInterpolator(spring37()).setDuration(ms37()*3/2).start();
    }
    private LinearLayout sizeRow37(){
        LinearLayout row=row(false);
        row.addView(text(tr("Window","Окно"),14,MINT),flex());
        TextView[] buttons=new TextView[3];
        Runnable select=()->{
            for(int i=0;i<3;i++){
                boolean on=size37()==i;
                buttons[i].setSelected(on);buttons[i].setTextColor(on?INK:WHITE);
                buttons[i].setBackground(pill(on?0xffa4efda:0x26c7d4ff,13));
            }
        };
        for(int i=0;i<3;i++){
            int index=i;
            String value="SML".substring(i,i+1);
            buttons[i]=chip34(value,false,()->{prefs.edit().putInt("size37",index).apply();select.run();});
            buttons[i].setContentDescription(tr("Window ","Окно ")+value);
            row.addView(new Space(this),dp(5),1);row.addView(buttons[i],dp(46),dp(42));
        }
        select.run();return row;
    }
    private void motionMenu37(){
        LinearLayout card=row(true),choices=row(false);
        card.setPadding(dp(18),dp(15),dp(18),dp(8));
        TextView heading=text("VANTA Motion",23,WHITE);heading.setTypeface(Typeface.DEFAULT_BOLD);
        card.addView(heading,FILL,dp(45));
        FrameLayout scene=new FrameLayout(this);
        TextView sample=text("",16,WHITE);sample.setSingleLine(false);sample.setTypeface(Typeface.DEFAULT_BOLD);
        sample.setBackground(lens(18,MINT,180));
        scene.addView(sample,new FrameLayout.LayoutParams(dp(145),dp(74),Gravity.CENTER));
        card.addView(scene,FILL,dp(116));
        String[] names={tr("Quick","Быстро"),tr("Smooth","Плавно"),tr("Bouncy","Упруго")};
        int[] ms={150,220,360};
        TextView[] presets=new TextView[3];
        TextView hint=text("",13,FAINT);hint.setSingleLine(false);
        Runnable refresh=()->{
            int i=ms37()==150?0:ms37()==360?2:1;
            sample.setText(names[i]+"\n"+ms[i]+tr(" ms"," мс"));
            GradientDrawable sky=new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{new int[]{0xff197982,0xff4956a8,0xffad547a}[i],0xff172441,0xff111523});
            sky.setCornerRadius(dp(20));scene.setBackground(sky);
            for(int n=0;n<3;n++){
                presets[n].setSelected(n==i);presets[n].setTextColor(n==i?INK:WHITE);
                presets[n].setBackground(pill(n==i?0xffa4efda:0x26c7d4ff,13));
            }
            hint.setText(motionEnabled()?tr("Tap a preset to try it.","Нажмите режим для просмотра."):
                tr("Motion paused by settings or Eco.","Анимации отключены в настройках или Eco."));
            pop37(sample);
        };
        for(int i=0;i<3;i++){
            int index=i;
            presets[i]=chip34(names[i],false,()->{prefs.edit().putInt("ms37",ms[index]).apply();refresh.run();});
            if(i>0)choices.addView(new Space(this),dp(5),1);
            choices.addView(presets[i],flex());
        }
        choices.setPadding(0,dp(10),0,dp(4));card.addView(choices,FILL,dp(58));
        card.addView(hint,FILL,dp(42));
        String[] keys={"motion37","fade37","spring37","reflect37"};
        String[] labels={tr("Motion","Анимации"),tr("Page transitions","Переходы страниц"),tr("Window spring","Пружина окна"),tr("Reflections","Отражения")};
        for(int i=0;i<keys.length;i++){
            String key=keys[i];
            android.widget.Switch toggle=new android.widget.Switch(this);
            toggle.setText(labels[i]);toggle.setContentDescription(labels[i]);toggle.setTextSize(15);toggle.setTextColor(WHITE);
            toggle.setChecked(prefs.getBoolean(key,true));
            toggle.setOnCheckedChangeListener((btn,on)->{
                prefs.edit().putBoolean(key,on).apply();
                if(key.equals("reflect37")){
                    if(!on)active.accent=MINT;
                    else if(active.page!=null)reflect36(active,active.page,active.url);
                }
                updateGlass();refresh.run();
            });
            card.addView(toggle,FILL,dp(46));
        }
        card.addView(sizeRow37(),FILL,dp(54));refresh.run();
        ScrollView body=new ScrollView(this);body.addView(card);
        showMenu(new AlertDialog.Builder(this).setView(body).setPositiveButton(android.R.string.ok,null));
    }
    private void flowMenu36(){
        if(active.secret)return;
        LinearLayout card=row(true);card.setPadding(dp(18),dp(16),dp(18),dp(12));
        AlertDialog[] dlg=new AlertDialog[1];
        ArrayList<Tab> chosen=new ArrayList<>(),options=new ArrayList<>();
        if(ready36(active))options.add(active);
        for(Tab t:tabs)if(t!=active&&ready36(t))options.add(t);
        if(!flow36.isEmpty())for(Tab t:flow36){if(ready36(t))chosen.add(t);}
        else chosen.addAll(options.subList(0,Math.min(2,options.size())));
        TextView title=text("VANTA Flow",23,WHITE);title.setTypeface(Typeface.DEFAULT_BOLD);
        card.addView(title,FILL,dp(44));
        TextView help=text(options.size()<2?tr("Open two regular HTTPS pages","Откройте две обычные HTTPS-страницы"):
            tr("Choose 2–4 tabs. ↗ floats a page.","Выберите 2–4 вкладки. ↗ открывает окно."),13,MINT);
        help.setSingleLine(false);card.addView(help,FILL,dp(50));
        final int[] axes={ratio36("flowX36"),ratio36("flowY36")};
        TextView apply=chip34("",true,()->{
            if(chosen.size()<2||active.secret)return;
            prefs.edit().putInt("flowX36",axes[0]).putInt("flowY36",axes[1]).apply();
            dlg[0].dismiss();mount36(chosen,false);
        });
        ArrayList<TextView> labels=new ArrayList<>();
        Runnable refresh=()->{
            for(int i=0;i<labels.size();i++){
                Tab t=options.get(i);int ix=chosen.indexOf(t);
                TextView v=labels.get(i);v.setText((ix<0?"+":""+(ix+1))+"    "+tabTitle(t));
                v.setBackground(pill(ix<0?0x16ffffff:0x445d9ee7,14));v.setSelected(ix>=0);
            }
            String label=tr("Split","Разделить")+"  ·  "+chosen.size();
            apply.setText(label);apply.setContentDescription(label);apply.setEnabled(chosen.size()>=2);
            apply.setAlpha(apply.isEnabled()?1f:.45f);
        };
        LinearLayout list=row(true);
        for(Tab t:options){
            LinearLayout line=row(false);line.setPadding(0,dp(3),0,dp(3));
            TextView select=chip34(tabTitle(t),false,()->{
                if(!chosen.remove(t)&&chosen.size()<4)chosen.add(t);
                refresh.run();
            });
            labels.add(select);select.setGravity(Gravity.START|Gravity.CENTER_VERTICAL);select.setPadding(dp(14),0,0,0);
            line.addView(select,flex());
            if(t!=active&&ready36(active)){
                TextView pop=chip34("↗",false,()->{
                    dlg[0].dismiss();mount36(java.util.Arrays.asList(active,t),true);
                });
                pop.setContentDescription(tr("Float ","В окно ")+tabTitle(t));pop.setTextSize(20);
                line.addView(new Space(this),dp(6),1);line.addView(pop,dp(48),FILL);
            }
            list.addView(line,FILL,dp(52));
        }
        ScrollView scroll=new ScrollView(this);scroll.addView(list);
        card.addView(scroll,FILL,dp(52*Math.min(options.size(),4)));
        if(options.size()>=2)for(int i=0;i<(options.size()>2?2:1);i++){
            int k=i;LinearLayout line=row(false);
            String name=k==0?tr("Width","Ширина"):tr("Height","Высота");
            TextView ratio=text(name+"  "+axes[k]+"%",13,MINT);
            SeekBar slider=new SeekBar(this);slider.setContentDescription(name);slider.setMax(40);slider.setProgress(axes[k]-30);
            slider.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){
                public void onProgressChanged(SeekBar s,int v,boolean user){axes[k]=v+30;ratio.setText(name+"  "+axes[k]+"%");}
                public void onStartTrackingTouch(SeekBar s){}
                public void onStopTrackingTouch(SeekBar s){}
            });
            line.addView(ratio,dp(104),FILL);line.addView(slider,flex());card.addView(line,FILL,dp(48));
        }
        refresh.run();
        if(options.size()>=2)card.addView(sizeRow37(),FILL,dp(56));
        if(options.size()>=2)card.addView(apply,FILL,dp(48));
        if(!flow36.isEmpty())card.addView(chip34(tr("One tab","Одна вкладка"),false,()->{dlg[0].dismiss();display();}),FILL,dp(46));
        ScrollView body=new ScrollView(this);body.addView(card);
        dlg[0]=showMenu(new AlertDialog.Builder(this).setView(body).setNegativeButton(android.R.string.cancel,null));
    }
    private LinearLayout cell36(Tab t){
        LinearLayout box=row(true);box.setPadding(dp(2),dp(2),dp(2),dp(2));
        TextView title=chip34("↗  "+tabTitle(t),false,()->switchTo(t));title.setTextSize(12);
        title.setContentDescription(tr("Expand ","Развернуть ")+tabTitle(t));
        box.addView(title,FILL,dp(39));box.addView(t.page,new LinearLayout.LayoutParams(FILL,0,1));
        return box;
    }
    private void mount36(java.util.List<Tab> chosen,boolean floating){
        if(active.secret||chosen.size()<2||chosen.size()>4||new java.util.HashSet<>(chosen).size()!=chosen.size())return;
        for(Tab t:chosen)if(!ready36(t))return;
        switchTo(chosen.get(0));
        clearMini();content.removeAllViews();
        flow36.addAll(chosen);
        for(Tab t:chosen){
            if(t.page==null){t.page=buildPage(t);t.page.loadUrl(t.url);}
            if(t.page.getParent() instanceof ViewGroup)((ViewGroup)t.page.getParent()).removeView(t.page);
            if(!isStopped)t.page.onResume();
        }
        if(floating){
            Tab other=chosen.get(1);
            content.addView(active.page,FILL,FILL);
            LinearLayout box=row(true),head=row(false);
            box.setBackground(lens(20,accent37(),250));box.setClipToOutline(true);box.setElevation(dp(12));
            TextView grip=text("≡   "+tabTitle(other),14,MINT);
            drag36(box,grip);
            head.addView(grip,flex());
            TextView expand=chip34("↗",false,()->switchTo(other)),close=chip34("×",false,this::display);
            expand.setContentDescription(tr("Return tab","Вернуть вкладку"));close.setContentDescription(tr("Hide window","Скрыть окно"));
            TextView resize=chip34("SML".substring(size37(),size37()+1),false,()->{});
            resize.setContentDescription(tr("Change window size","Изменить размер окна"));
            resize.setOnClickListener(v->{
                prefs.edit().putInt("size37",(size37()+1)%3).apply();
                resize.setText("SML".substring(size37(),size37()+1));
                fit37(box,box.getX()+box.getWidth()/2f>=content.getWidth()/2f,box.getY());pop37(box);
            });
            head.addView(resize,dp(44),FILL);
            head.addView(expand,dp(44),FILL);head.addView(close,dp(44),FILL);
            box.addView(head,FILL,dp(46));box.addView(other.page,new LinearLayout.LayoutParams(FILL,0,1));
            content.addView(box,new FrameLayout.LayoutParams(1,1,Gravity.TOP|Gravity.LEFT));
            fit37(box,true,dp(10));pop37(box);
            View.OnLayoutChangeListener refit=(v,l,t,r,b,ol,ot,or,ob)->{
                if(box.getParent()==content&&(or-ol!=r-l||ob-ot!=b-t))
                    fit37(box,or<=ol||box.getX()+box.getWidth()/2f>=(or-ol)/2f,box.getY());
            };
            content.addOnLayoutChangeListener(refit);
            box.addOnAttachStateChangeListener(new View.OnAttachStateChangeListener(){
                public void onViewAttachedToWindow(View v){}
                public void onViewDetachedFromWindow(View v){content.removeOnLayoutChangeListener(refit);}
            });
            return;
        }
        LinearLayout grid=row(false);
        int x=ratio36("flowX36"),y=ratio36("flowY36");
        for(int i=0;i<2;i++){
            LinearLayout col=row(true);boolean pair=chosen.size()>i+2;
            col.addView(cell36(chosen.get(i)),new LinearLayout.LayoutParams(FILL,0,pair?y:100));
            if(pair)col.addView(cell36(chosen.get(i+2)),new LinearLayout.LayoutParams(FILL,0,100-y));
            grid.addView(col,new LinearLayout.LayoutParams(0,FILL,i==0?x:100-x));
        }
        content.addView(grid,FILL,FILL);
    }
    private void fit37(LinearLayout box,boolean right,float y){
        int w=content.getWidth(),h=content.getHeight(),s=size37();
        if(w<=0||h<=0)return;
        FrameLayout.LayoutParams lp=(FrameLayout.LayoutParams)box.getLayoutParams();
        lp.width=Math.max(1,Math.min(w-dp(16),Math.min(dp(370+140*s),Math.max(dp(214),w*(66+s*14)/100))));
        lp.height=Math.max(1,Math.min(h-dp(16),Math.min(dp(440+140*s),Math.max(dp(130),h*(42+s*18)/100))));
        box.setLayoutParams(lp);
        box.setTranslationX(right?w-lp.width-dp(8):dp(8));
        box.setTranslationY(Math.max(0,Math.min(h-lp.height,y)));
    }
    private void drag36(LinearLayout box,TextView handle){
        handle.setOnTouchListener(new View.OnTouchListener(){
            float dx,dy;
            public boolean onTouch(View v,MotionEvent e){
                if(e.getActionMasked()==MotionEvent.ACTION_DOWN){
                    box.animate().cancel();box.setScaleX(1);box.setScaleY(1);
                    dx=box.getX()-e.getRawX();dy=box.getY()-e.getRawY();
                }
                if(e.getActionMasked()==MotionEvent.ACTION_MOVE){
                    box.setX(Math.max(0,Math.min(content.getWidth()-box.getWidth(),dx+e.getRawX())));
                    box.setY(Math.max(0,Math.min(content.getHeight()-box.getHeight(),dy+e.getRawY())));
                }
                if(e.getActionMasked()==MotionEvent.ACTION_UP && prefs.getBoolean("spring37",true)){
                    float room=Math.max(0,content.getWidth()-box.getWidth());
                    float x=box.getX()<room/2?Math.min(dp(8),room):Math.max(0,room-dp(8));
                    if(bounce37())box.animate().x(x).setInterpolator(spring37()).setDuration(ms37()*3/2)
                        .setUpdateListener(a->box.setX(Math.max(0,Math.min(room,box.getX())))).start();
                    else box.setX(x);
                }
                return true;
            }
        });
    }
    private void clearMini(){
        if(mini==null)return;
        LinearLayout parent=(LinearLayout)mini.getParent();
        parent.removeView(mini);content.removeView(parent);
        mini.stopLoading();mini.destroy();mini=null;
    }
    private void preview(String url){preview(url,false);}
    private void preview(String url,boolean app){
        if(!allowed(url)||active.secret||barred36(url))return;
        clearMini();
        LinearLayout box=row(true);box.setBackground(lens(24,accent37(),248));box.setClipToOutline(true);box.setElevation(dp(14));
        LinearLayout header=row(false);
        TextView handle=text("≡   "+Uri.parse(url).getHost(),14,MINT);
        drag36(box,handle);
        header.addView(handle,flex());
        TextView expand=text("↗",20,WHITE),close=text("×",24,WHITE);
        expand.setContentDescription(tr("Open in new tab","Открыть в новой вкладке"));
        close.setContentDescription(tr("Close preview","Закрыть просмотр"));
        TextView share=text("↑",20,WHITE);
        share.setContentDescription(tr("Share link","Поделиться ссылкой"));
        share.setOnClickListener(v->{if(mini!=null)shareLink(allowed(mini.getUrl())?mini.getUrl():url);});
        expand.setOnClickListener(v->{
            if(mini==null || active.secret)return;
            String target=allowed(mini.getUrl())?mini.getUrl():url;
            clearMini();open();visit(target);
        });
        close.setOnClickListener(v->clearMini());
        header.addView(share,dp(48),FILL);
        header.addView(expand,dp(48),FILL);header.addView(close,dp(48),FILL);
        box.addView(header,FILL,dp(48));
        mini=new WebView(this);
        if(profiles)WebViewCompat.setProfile(mini,"eclipse-preview");
        mini.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        mini.getSettings().setAllowFileAccess(false);mini.getSettings().setAllowContentAccess(false);
        if(app){mini.getSettings().setJavaScriptEnabled(true);mini.getSettings().setDomStorageEnabled(true);}
        mini.setWebViewClient(new WebViewClient(){
            @Override public boolean onRenderProcessGone(WebView view,android.webkit.RenderProcessGoneDetail detail){
                if(view==mini){mini=null;content.removeView(box);}
                box.removeView(view);view.destroy();return true;
            }
            public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return !allowed(r.getUrl().toString())||barred36(r.getUrl().toString());}
            public void onPageStarted(WebView w,String target,Bitmap b){handle.setText("≡   "+Uri.parse(target).getHost());}
            public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
                String h=r.getUrl().getHost();
                if(shield && h!=null && !r.isForMainFrame())for(String d:blocked)if(h.equals(d)||h.endsWith("."+d))return intercept(active);
                return null;
            }
        });
        box.addView(mini,FILL,FILL);
        int width=Math.min(dp(wide?472:390),Math.max(1,content.getWidth()-dp(20)));
        FrameLayout.LayoutParams pos=new FrameLayout.LayoutParams(width,content.getHeight()*3/5,
            wide?Gravity.TOP|Gravity.END:Gravity.BOTTOM|Gravity.CENTER_HORIZONTAL);
        pos.setMargins(dp(10),dp(10),dp(10),dp(10));
        content.addView(box,pos);
        mini.loadUrl(url);feedback();
        if(motionEnabled()){
            box.setAlpha(.45f);box.setTranslationY(dp(10));
            box.animate().alpha(1).translationY(0).setInterpolator(GLIDE).setDuration(185).start();
        }
    }
    private void restartIsland(){timer.removeCallbacks(poll);timer.post(poll);}
    private final Runnable poll=new Runnable(){
        public void run(){
            if(isStopped||isDestroyed()||active==null)return;
            timer.postDelayed(this,gameEnd!=0||lastDownload!=0?900:2600);
            if(!eco()&&!active.secret&&active.page!=null&&!active.loading&&active.page.isShown()&&!focusCover36&&hasWindowFocus())reflect36(active,active.page,active.url);
            if(lastDownload!=0 && !active.secret){
                long job=lastDownload;
                java.util.concurrent.CompletableFuture.supplyAsync(()->{
                    try(android.database.Cursor c=getSystemService(DownloadManager.class).query(new DownloadManager.Query().setFilterById(job))){
                        if(c!=null&&c.moveToFirst()){
                            if(c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS))>=DownloadManager.STATUS_SUCCESSFUL)return -1;
                            long size=c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
                            return size<=0?0:(int)(100*c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR))/size);
                        }
                    }catch(Exception ignored){}
                    return -1;
                }).thenAccept(n->timer.post(()->{if(lastDownload==job&&!active.secret&&!isDestroyed()&&!isStopped){if(n<0){lastDownload=0;prefs.edit().remove("activeDownload").apply();}else badge("↓   "+n+"%",BrowserActivity.this::downloads);}}));
            }else if(gameEnd>0){
                long left=Math.max(0,(gameEnd-SystemClock.elapsedRealtime()+999)/1000);
                badge(left==0?tr("Time!   ×","Время!   ×"):String.format(Locale.ROOT,"◷    %02d:%02d    ×",left/60,left%60),()->{gameEnd=0;restartIsland();});
            }else if(active.page!=null&&!active.secret&&!active.loading){
                Tab tab=active;
                WebView source=tab.page;String address35=tab.url;
                source.evaluateJavascript("(()=>{const e=document.querySelector('audio,video');return !e||e.ended||(e.paused&&!e.currentTime)?0:e.paused?1:2})()",v->{
                    if(active!=tab||source!=tab.page||!address35.equals(tab.url)||tab.loading||gameEnd!=0||lastDownload!=0)return;
                    tab.media35="2".equals(v)||"1".equals(v);
                    if("2".equals(v)||"1".equals(v))badge(("2".equals(v)?"Ⅱ    ":"▶    ")+tab.title,()->{
                        if(tab==active&&tab.page!=null)tab.page.evaluateJavascript("(()=>{const e=document.querySelector('audio,video');if(e)e.paused?e.play():e.pause()})()",null);
                        restartIsland();
                    });else island.setVisibility(View.GONE);
                });
            }else island.setVisibility(View.GONE);
        }
    };
    private final class MediaChip extends TextView{
        final Paint wave=new Paint(Paint.ANTI_ALIAS_FLAG);
        MediaChip(){super(BrowserActivity.this);setGravity(Gravity.CENTER);setTextSize(13);setTextColor(MINT);setSingleLine();setEllipsize(TextUtils.TruncateAt.END);wave.setColor(MINT);}
        @Override protected void onDraw(Canvas c){
            super.onDraw(c);
            if(!getText().toString().startsWith("Ⅱ"))return;
            double phase=SystemClock.uptimeMillis()*.009;
            for(int i=0;i<5;i++){
                float h=dp(5)+dp(3)*(float)Math.sin(phase+i*1.7);
                int x=dp(8+i*3),y=getHeight()/2;
                c.drawRoundRect(x,y-h,x+dp(2),y+h,dp(1),dp(1),wave);
            }
            if(hasWindowFocus()&&isShown()&&!eco()&&android.animation.ValueAnimator.areAnimatorsEnabled())postInvalidateDelayed(32);
        }
    }
    private void badge(String label,Runnable action){
        island.setPadding(dp(label.startsWith("Ⅱ")?29:18),0,dp(18),0);
        island.setText(label);island.setVisibility(View.VISIBLE);island.setOnClickListener(v->action.run());
    }

    private String dockOrder(){
        return Relay.dock(prefs.getString("relayDock",null));
    }
    private void configureDock(){
        String order=dockOrder();
        String[] base={tr("Back","Назад"),tr("Forward","Вперёд"),
            prefs.getBoolean("quickDownload",false)?tr("Downloads","Загрузки"):tr("Bookmarks","Закладки"),
            tr("Bookmark","В закладки"),tr("Menu","Меню"),tr("Language","Язык")};
        String[] labels=new String[base.length];
        for(int i=0;i<base.length;i++)labels[i]=(i+1)+"    "+base[order.charAt(i)-'0'];
        showMenu(new AlertDialog.Builder(this).setTitle(tr("Toolbar","Панель"))
            .setItems(labels,(d,from)->{
                String[] slots=new String[base.length];
                for(int i=0;i<slots.length;i++)slots[i]=tr("Position ","Позиция ")+(i+1);
                showMenu(new AlertDialog.Builder(this).setTitle(labels[from])
                    .setSingleChoiceItems(slots,from,(dialog,to)->{
                        StringBuilder next=new StringBuilder(order);
                        next.deleteCharAt(from);next.insert(to,order.charAt(from));
                        prefs.edit().putString("relayDock",next.toString()).apply();
                        dialog.dismiss();feedback();layout();configureDock();
                    }).setNegativeButton(android.R.string.cancel,null));
            })
            .setNeutralButton(tr("Reset","Сбросить"),(d,n)->{
                prefs.edit().remove("relayDock").apply();feedback();layout();configureDock();
            }).setPositiveButton(tr("Done","Готово"),null));
    }

    private void preferences(){
        String[] labels={tr("Energy saver","Энергосбережение"),tr("Haptics","Тактильная отдача"),
            tr("Favorites on Home","Избранное на главной"),tr("Biometric lock for private tabs","Биометрия для приватных вкладок"),tr("Address bar at the top","Адресная строка сверху"),tr("Tabs on the left","Вкладки слева"),tr("Downloads instead of bookmarks","Загрузки вместо закладок"),tr("Recently visited on Home","Недавние сайты на главной"),"Liquid Glass  ·  "+FINISHES[finishIndex()]};
        String[] keys={"eco","touch","tiles","bio","addressTop","leftTabs","quickDownload","recent23","lumen.finish"};
        boolean[] checked={eco(),prefs.getBoolean("touch",true),prefs.getBoolean("tiles",true),prefs.getBoolean("bio",false),prefs.getBoolean("addressTop",wide),prefs.getBoolean("leftTabs",false),prefs.getBoolean("quickDownload",false),prefs.getBoolean("recent23",false),true};
        showMenu(new AlertDialog.Builder(this).setTitle(tr("Settings and tools","Настройки и инструменты"))
            .setMultiChoiceItems(labels,checked,(d,i,on)->{
                if(i==8){d.dismiss();materials();return;}
                if(i==3){
                    d.dismiss();
                    authenticate(()->{prefs.edit().putBoolean("bio",on).apply();preferences();});
                }else{prefs.edit().putBoolean(keys[i],on).apply();rate();feedback();if(i>=4)layout();else display();}
            }).setNegativeButton(tr("Toolbar","Панель"),(d,n)->configureDock()).setPositiveButton(android.R.string.ok,null).setNeutralButton(tr("Blocked hosts","Список доменов"),(d,i)->domains()));
    }
    private void switchMode(){
        if(!active.secret && prefs.getBoolean("bio",false))authenticate(()->{if(!active.secret)switchModeNow();});
        else switchModeNow();
    }
    private void switchModeNow(){
        if(!active.secret && !profiles){
            flash(tr("Private profiles require a newer WebView","Для приватных вкладок обновите WebView"));
            return;
        }
        if(active.secret){
            unfocus();
            for(Tab t:tabs)if(t.secret)t.draft=null;
        }
        for(int n=tabs.size()-1;n>=0;n--){
            if(tabs.get(n).secret!=active.secret){switchTo(tabs.get(n));return;}
        }
        Tab tab=new Tab();tab.secret=!active.secret;
        tabs.add(tab);switchTo(tab);
    }
    private String tabCount(int n){
        if(!ru)return n+(n==1?" tab":" tabs");
        if(n%100>=11 && n%100<=14)return n+" вкладок";
        return n+(n%10==1?" вкладка":n%10>=2 && n%10<=4?" вкладки":" вкладок");
    }
    private View card(MirageCards cards,Tab tab,int width,Runnable choose,Runnable remove,Runnable menu){
        LinearLayout item=row(true);
        FrameLayout preview=new FrameLayout(this);
        preview.setBackground(pill(INK,17));
        preview.setClipToOutline(true);
        Bitmap image=previews.get(tab);
        if(!tab.secret && image!=null){
            ImageView photo=new ImageView(this);
            photo.setImageBitmap(image);
            photo.setScaleType(ImageView.ScaleType.FIT_START);
            preview.addView(photo,FILL,FILL);
        }else if(tab.secret || !tab.url.isEmpty()){
            LinearLayout holder=row(true);
            holder.addView(text(tab.secret?"🔒":"◎",24,MINT),FILL,dp(46));
            holder.addView(text(tab.secret?tr("Private","Приватная"):Uri.parse(tab.url).getHost(),12,WHITE),FILL,dp(22));
            preview.addView(holder,FILL,FILL);
        }else{
            Sky sky=new Sky();sky.still=true;
            preview.addView(sky,FILL,FILL);
            LinearLayout home=row(true);
            home.setPadding(0,0,0,width/5);
            ImageView mark=new ImageView(this);
            mark.setImageResource(R.drawable.mark);
            home.addView(mark,width/4,width/4);
            TextView word=text("VANTA",16,WHITE);word.setLetterSpacing(.18f);word.setTypeface(Typeface.DEFAULT_BOLD);
            home.addView(word,FILL,dp(27));
            TextView pulse=text("LUMEN",9,MINT);pulse.setLetterSpacing(.26f);
            home.addView(pulse,FILL,dp(22));
            TextView search=text(tr("Search the web","Начать поиск"),10,WHITE);
            search.setBackground(pill(0x20ffffff,24));
            home.addView(search,(int)(width*.72),dp(25));
            preview.addView(home,FILL,FILL);
        }
        GradientDrawable edge=pill(Color.TRANSPARENT,17);
        edge.setStroke(dp(tab==active?2:1),tab==active?MINT:0x36ffffff);
        preview.setForeground(edge);
        ImageButton close=button(R.drawable.close,tr("Close tab, ","Закрыть вкладку, ")+tabTitle(tab),remove);
        close.setColorFilter(WHITE);close.setBackground(null);
        FrameLayout corner=new FrameLayout(this);
        View shade=new View(this);shade.setBackground(pill(0xc0000000,20));
        corner.addView(shade,new FrameLayout.LayoutParams(dp(26),dp(26),Gravity.CENTER));
        corner.addView(close,FILL,FILL);
        preview.addView(corner,new FrameLayout.LayoutParams(dp(44),dp(44),Gravity.END|Gravity.TOP));
        item.addView(preview,width,(int)(width*1.36f));
        TextView label=text((tab.url.isEmpty()?"▦  ":"◎  ")+tabTitle(tab),13,tab==active?MINT:WHITE);
        label.setTypeface(Typeface.create("sans-serif-medium",Typeface.NORMAL));
        item.addView(label,width,dp(34));
        item.setContentDescription(tr("Switch to ","Перейти на ")+tabTitle(tab));
        item.setTag(tab);
        cards.bind(item,preview,corner,choose,remove,menu);
        return item;
    }
    private void overview(){
        if((overviewWindow!=null && overviewWindow.isShowing()) || isFinishing() || isDestroyed())return;
        unfocus();
        capture(active);
        Dialog dialog=new Dialog(this,android.R.style.Theme_Material_NoActionBar);
        overviewWindow=dialog;
        dialog.setOnDismissListener(d->{if(overviewWindow==dialog)overviewWindow=null;});
        Window window=dialog.getWindow();
        window.setWindowAnimations(0);
        FrameLayout stage=new FrameLayout(this);
        boolean motion=!eco()&&android.animation.ValueAnimator.areAnimatorsEnabled();
        if(motion && Build.VERSION.SDK_INT>=31 && getSystemService(WindowManager.class).isCrossWindowBlurEnabled()){
            window.addFlags(WindowManager.LayoutParams.FLAG_BLUR_BEHIND);
            WindowManager.LayoutParams params=window.getAttributes();
            params.setBlurBehindRadius(dp(26));window.setAttributes(params);
        }
        if(active.secret)window.addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE|WindowManager.LayoutParams.SOFT_INPUT_STATE_HIDDEN);
        LinearLayout sheet=row(true);
        sheet.setBackground(new GradientDrawable(GradientDrawable.Orientation.TL_BR,new int[]{0xec354256,0xf3090b12,0xe7212438}));
        sheet.setFocusableInTouchMode(true);
        if(Build.VERSION.SDK_INT>=30){
            window.setDecorFitsSystemWindows(false);
            sheet.setOnApplyWindowInsetsListener((v,i)->{
                Insets safe=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(safe.left,safe.top,safe.right,safe.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        LinearLayout head=row(false);
        head.setPadding(dp(14),0,dp(14),0);
        EditText query=new EditText(this);
        query.setHint(tr("Title, address or group","Название, адрес или группа"));
        query.setHintTextColor(FAINT);query.setTextColor(WHITE);
        query.setSingleLine(true);query.setTextSize(15);
        query.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
        query.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        query.setImeOptions(EditorInfo.IME_ACTION_DONE|EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);
        query.setPadding(dp(12),0,dp(12),0);query.setBackground(null);
        query.setVisibility(View.INVISIBLE);
        TextView heading=text(tr("Tabs","Вкладки"),18,WHITE);
        ImageButton search=button(R.drawable.find,tr("Search tabs","Поиск вкладок"),()->{});
        search.setBackground(pill(0x1fffffff,30));
        search.setOnClickListener(v->{
            boolean show=query.getVisibility()!=View.VISIBLE;
            search.setImageResource(show?R.drawable.close:R.drawable.find);
            search.setContentDescription(show?tr("Cancel","Отмена"):tr("Search tabs","Поиск вкладок"));
            query.setVisibility(show?View.VISIBLE:View.INVISIBLE);
            heading.setVisibility(show?View.INVISIBLE:View.VISIBLE);
            InputMethodManager keyboard=getSystemService(InputMethodManager.class);
            if(show){query.requestFocus();keyboard.showSoftInput(query,InputMethodManager.SHOW_IMPLICIT);}
            else{query.setText("");sheet.requestFocus();keyboard.hideSoftInputFromWindow(sheet.getWindowToken(),0);}
        });
        head.addView(search);
        heading.setTypeface(Typeface.create("sans-serif-medium",Typeface.NORMAL));
        FrameLayout center=new FrameLayout(this);center.addView(heading,FILL,FILL);center.addView(query,FILL,FILL);
        head.addView(center,flex());
        TextView undo=text("↶",26,MINT);
        undo.setContentDescription(tr("Undo close","Отменить закрытие"));
        undo.setVisibility(View.GONE);
        head.addView(undo,dp(48),dp(48));
        undo.setOnClickListener(v->{dialog.dismiss();reopen();});
        Runnable create=()->{dialog.dismiss();open();};
        TextView more=text("•••",17,WHITE);more.setBackground(pill(0x1fffffff,30));
        more.setContentDescription(tr("More","Ещё"));
        more.setOnClickListener(v->{
            PopupMenu popup=new PopupMenu(this,v);
            popup.getMenu().add(tr("New tab","Новая вкладка")).setOnMenuItemClickListener(m->{create.run();return true;});
            popup.getMenu().add(tr("Tab groups","Группы вкладок")).setOnMenuItemClickListener(m->{dialog.dismiss();groups();return true;});
            popup.getMenu().add(active.pinned?tr("Unpin tab","Открепить вкладку"):tr("Pin tab","Закрепить вкладку")).setOnMenuItemClickListener(m->{dialog.dismiss();pin(active);return true;});
            if(!active.secret && !closed.isEmpty())popup.getMenu().add(tr("Reopen closed tab","Вернуть вкладку")).setOnMenuItemClickListener(m->{dialog.dismiss();reopen();return true;});
            popup.getMenu().add(tr("Close all tabs","Закрыть все")).setOnMenuItemClickListener(m->{closeAll(dialog);return true;});
            popup.show();
        });
        head.addView(more,dp(48),dp(48));
        sheet.addView(head,FILL,dp(72));
        GridView grid=new GridView(this);
        MirageCards cards=new MirageCards(stage,content,grid,motion,prefs.getBoolean("touch",true));
        grid.setPadding(dp(14),dp(3),dp(14),dp(3));
        grid.setHorizontalSpacing(dp(14));grid.setVerticalSpacing(dp(7));
        grid.setSelector(new android.graphics.drawable.ColorDrawable(Color.TRANSPARENT));
        grid.setClipToPadding(false);grid.setVerticalScrollBarEnabled(false);
        TextView empty=text(tr("No matching tabs","Вкладок не найдено"),15,FAINT);
        sheet.addView(grid,new LinearLayout.LayoutParams(FILL,0,1f));
        sheet.addView(empty,new LinearLayout.LayoutParams(FILL,0,1f));
        grid.setEmptyView(empty);

        LinearLayout dock=row(false);
        dock.setPadding(dp(12),0,dp(12),0);
        ImageButton add=button(R.drawable.add,tr("New tab","Новая вкладка"),create);
        add.setBackground(pill(0x20ffffff,30));
        dock.addView(add);
        LinearLayout modes=row(false);modes.setPadding(dp(4),dp(4),dp(4),dp(4));modes.setBackground(lens(28,MINT,195));
        TextView secret=text(tr("Private","Приватные"),13,WHITE),normal=text("",13,WHITE);
        modes.addView(secret,flex());modes.addView(normal,flex());
        LinearLayout.LayoutParams slot=new LinearLayout.LayoutParams(0,dp(46),1f);
        slot.setMargins(dp(6),0,dp(6),0);dock.addView(modes,slot);
        TextView done=text("✓",23,INK);done.setBackground(pill(MINT,30));
        done.setContentDescription(tr("Done","Готово"));
        done.setOnClickListener(v->dialog.dismiss());
        dock.addView(done,dp(48),dp(48));
        sheet.addView(dock,Math.min(dp(480),getResources().getDisplayMetrics().widthPixels),dp(74));

        class TabAdapter extends BaseAdapter {
            final ArrayList<Tab> found=new ArrayList<>();
            void filter(){
                cards.reset();
                heading.setText(active.secret?tr("Private","Приватные"):tr("Tabs","Вкладки"));
                String q=query.getText().toString().trim().toLowerCase(Locale.ROOT);
                found.clear();
                int count=0;
                for(Tab tab:tabs){
                    if(!tab.secret)count++;
                    if(tab.secret==active.secret && (caption(tab)+" "+tab.url).toLowerCase(Locale.ROOT).contains(q))found.add(tab);
                }
                normal.setText(tabCount(count));
                normal.setBackground(active.secret?null:pill(0x33ffffff,28));
                secret.setBackground(active.secret?pill(0x33ffffff,28):null);
                normal.setSelected(!active.secret);secret.setSelected(active.secret);
                notifyDataSetChanged();
            }
            public int getCount(){return found.size();}
            public Tab getItem(int position){return found.get(position);}
            public long getItemId(int position){return position;}
            public View getView(int position,View convert,ViewGroup parent){
                Tab tab=getItem(position);
                Runnable remove=()->{
                    if(!dialog.isShowing() || tab.secret!=active.secret || !tabs.contains(tab))return;
                    BrowserActivity.this.close(tab);
                    if(!tab.secret)undo.setVisibility(View.VISIBLE);
                    filter();
                };
                View cell=card(cards,tab,Math.max(1,grid.getColumnWidth()),()->{
                    if(dialog.isShowing() && tabs.contains(tab) && tab.secret==active.secret){dialog.dismiss();switchTo(tab);}
                },remove,()->{
                    String[] actions={tab.pinned?tr("Unpin tab","Открепить вкладку"):tr("Pin tab","Закрепить вкладку"),
                        tr("Tab groups","Группы вкладок"),tr("Close tab","Закрыть вкладку")};
                    showMenu(new AlertDialog.Builder(BrowserActivity.this).setTitle(tabTitle(tab)).setItems(actions,(d,i)->{
                        if(!dialog.isShowing()||tab.secret!=active.secret||!tabs.contains(tab))return;
                        if(i==0){pin(tab);filter();}
                        if(i==1){dialog.dismiss();switchTo(tab);groups();}
                        if(i==2)remove.run();
                    }));
                });
                cell.setOnDragListener((v,e)->{
                    if(!(e.getLocalState() instanceof Tab from)||from.secret!=tab.secret||from.pinned!=tab.pinned)return false;
                    if(e.getAction()==DragEvent.ACTION_DRAG_ENTERED)v.setAlpha(.56f);
                    if(e.getAction()==DragEvent.ACTION_DRAG_EXITED||e.getAction()==DragEvent.ACTION_DRAG_ENDED)v.setAlpha(1);
                    if(e.getAction()==DragEvent.ACTION_DROP && tab!=from){
                        int to=tabs.indexOf(tab);
                        if(to>=0&&tabs.remove(from)){tabs.add(to,from);tabsView();save();feedback();filter();}
                    }
                    return true;
                });
                return cell;
            }
        }
        TabAdapter adapter=new TabAdapter();
        grid.setNumColumns(Math.max(2,Math.min(6,(getResources().getConfiguration().screenWidthDp-12)/190)));
        grid.setAdapter(adapter);
        adapter.filter();
        grid.setSelection(adapter.found.indexOf(active));
        View.OnClickListener mode=v->{
            if((v==secret)==active.secret)return;
            undo.setVisibility(View.GONE);
            if(v==secret && prefs.getBoolean("bio",false)){
                authenticate(()->{if(dialog.isShowing()){dialog.dismiss();switchModeNow();overview();}});return;
            }
            if(v==secret)window.addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            switchMode();
            query.setText("");adapter.filter();
            grid.setSelection(adapter.found.indexOf(active));
            // A private grid can remain visible during this frame. Keep the dialog secure until dismissal.
        };
        secret.setOnClickListener(mode);normal.setOnClickListener(mode);
        query.addTextChangedListener(new TextWatcher(){
            public void beforeTextChanged(CharSequence s,int a,int b,int c){}
            public void onTextChanged(CharSequence s,int a,int b,int c){adapter.filter();}
            public void afterTextChanged(Editable s){}
        });
        stage.addView(sheet,FILL,FILL);
        dialog.setContentView(stage);
        sheet.requestFocus();
        dialog.show();
        window.setLayout(FILL,FILL);
        if(motion){sheet.setAlpha(.45f);sheet.setTranslationY(dp(14));sheet.animate().alpha(1).translationY(0).setDuration(205).setInterpolator(new android.view.animation.PathInterpolator(.22f,.8f,.28f,1)).start();}
    }
    // Both scrolling halves sit on one stationary sheet. Keep the 48dp touch targets.
    private final class LightBar extends LinearLayout {
        private final Paint gleam=new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Matrix shineAt=new Matrix();
        private final Shader shine=new LinearGradient(-dp(65),0,dp(65),0,
            new int[]{0x00ffffff,0xd4e7faff,0x00ffffff},null,Shader.TileMode.CLAMP);
        private float lightX=-1;
        LightBar(){super(BrowserActivity.this);setOrientation(HORIZONTAL);setGravity(Gravity.CENTER);}
        private void track(MotionEvent e){
            if(!motionEnabled())return;
            int action=e.getActionMasked();
            lightX=action==MotionEvent.ACTION_CANCEL||action==MotionEvent.ACTION_UP||action==MotionEvent.ACTION_HOVER_EXIT?-1:e.getX();
            invalidate();
        }
        @Override public boolean dispatchTouchEvent(MotionEvent e){track(e);return super.dispatchTouchEvent(e);}
        @Override public boolean dispatchHoverEvent(MotionEvent e){track(e);return super.dispatchHoverEvent(e);}
        @Override protected void dispatchDraw(Canvas canvas){
            super.dispatchDraw(canvas);
            if(lightX<0||!motionEnabled())return;
            shineAt.setTranslate(lightX,0);shine.setLocalMatrix(shineAt);
            gleam.setShader(shine);
            canvas.drawRect(dp(18),dp(2),getWidth()-dp(18),dp(3),gleam);
        }
    }
    private PopupWindow lightPreview;
    private void hideLightPreview(){
        if(lightPreview!=null){lightPreview.dismiss();lightPreview=null;}
    }
    private LinearLayout previewLight(Tab tab){
        LinearLayout box=row(true);
        box.setBackground(lens(17,tab.accent,245));
        box.setPadding(dp(9),dp(9),dp(9),dp(9));
        Bitmap image=tab.secret?null:previews.get(tab);
        if(image!=null&&!image.isRecycled()){
            ImageView thumbnail=new ImageView(this);
            thumbnail.setImageBitmap(image);
            thumbnail.setScaleType(ImageView.ScaleType.CENTER_CROP);
            box.addView(thumbnail,FILL,dp(112));
        }
        TextView title=text(tab.secret?tr("Private","Приватная вкладка"):tabTitle(tab),13,WHITE);
        title.setSingleLine();title.setEllipsize(TextUtils.TruncateAt.END);
        box.addView(title,FILL,dp(32));
        return box;
    }
    private View.DragShadowBuilder lightShadow(Tab tab,View original){
        if(tab.secret)return new View.DragShadowBuilder(original);
        LinearLayout card=previewLight(tab);
        card.measure(View.MeasureSpec.makeMeasureSpec(dp(196),View.MeasureSpec.EXACTLY),
            View.MeasureSpec.makeMeasureSpec(dp(180),View.MeasureSpec.AT_MOST));
        card.layout(0,0,card.getMeasuredWidth(),card.getMeasuredHeight());
        return new View.DragShadowBuilder(original){
            @Override public void onProvideShadowMetrics(Point size,Point touch){
                size.set(card.getWidth(),card.getHeight());touch.set(card.getWidth()/2,card.getHeight()-dp(8));
            }
            @Override public void onDrawShadow(Canvas canvas){card.draw(canvas);}
        };
    }
    private GradientDrawable tabBeam,tabPool;
    private android.graphics.drawable.ClipDrawable lightFill;
    private void lightProgress(int n){
        if(lightFill!=null)lightFill.setLevel(Math.max(600,Math.min(10000,n*100)));
    }
    private int beamTint;
    private void paintTabAccent(){
        int tint=active.secret?0xffd0acff:accent37();
        int light=Color.rgb((Color.red(tint)+145)/2,(Color.green(tint)+213)/2,(Color.blue(tint)+255)/2);
        if(beamTint==light)return;
        beamTint=light;
        int clear=light&0xffffff;
        tabBeam.setColors(new int[]{clear,light,0xfff8feff,light,clear});
        tabPool.setColors(new int[]{0x09ebf8ff,0x10d2eaff,clear|0x4d000000});
    }
    private void tabMaterial(){
        boolean solid=finishIndex()==2||prefs.getBoolean("oled",false);
        GradientDrawable bar;
        if(solid)bar=pill(0xff101116,17);
        else if(finishIndex()==1)bar=lens(17,MINT,240);
        else {
            int veil=255-Math.min(95,Math.max(0,prefs.getInt("glass",72)));
            bar=new GradientDrawable(GradientDrawable.Orientation.TL_BR,new int[]{
                0xdd3c4c6b,(veil<<24)|0x00162340,(veil<<24)|0x000c132b,0xc9323c61});
            bar.setCornerRadius(dp(17));
        }
        bar.setStroke(Math.max(1,dp(1)),solid?0x28ffffff:0x61dceaff);
        tabHeader.setBackground(new android.graphics.drawable.InsetDrawable(bar,dp(3),dp(2),dp(3),dp(2)));
        tabHeader.setPadding(dp(4),dp(2),dp(4),dp(2));
    }
    private void tabsView() {
        hideLightPreview();lightFill=null;
        boolean switched=active!=null && (active.caption==null||!active.caption.isSelected());
        tabPool=null;tabBeam=null;
        tabMaterial();
        strip.removeAllViews();rightStrip.removeAllViews();
        for(Tab tab:tabs)tab.caption=null;
        ArrayList<Tab> visible=visibleTabs();
        updateCount(visible.size());
        if(!wide)address.setContentDescription(active.pinned ? "◆ "+tr("Pinned","Закреплено") : null);
        int split=Mirage.leftCount(visible.size());
        int usable=(getResources().getConfiguration().screenWidthDp-(wide?164:68))/2;
        int width=Mirage.chipWidth(usable,visible.size());
        int position=0;
        for(Tab tab:visible) {
            LinearLayout chip=row(false);
            tab.compactLight=tab!=active && visible.size()>=5 && split*112>usable;
            int cardWidth=tab.compactLight?dp(58):dp(width);
            tab.caption=text(caption(tab),width<150?12:14,tab==active?WHITE:0xffcedbef);
            tab.caption.setTypeface(Typeface.create("sans-serif-medium",Typeface.NORMAL));
            tab.caption.setSingleLine(true);tab.caption.setEllipsize(TextUtils.TruncateAt.END);
            tab.caption.setSelected(active==tab);
            tab.caption.setContentDescription(tabTitle(tab));
            tab.caption.setGravity(tab.compactLight?Gravity.CENTER:Gravity.CENTER_VERTICAL);
            tab.caption.setPadding(tab.compactLight?0:dp(12),0,0,0);
            tab.caption.setOnHoverListener((v,e)->{
                if(e.getActionMasked()==MotionEvent.ACTION_HOVER_EXIT)hideLightPreview();
                if(e.getActionMasked()==MotionEvent.ACTION_HOVER_ENTER && !tab.secret && !active.secret && tab!=active && v.isAttachedToWindow()){
                    hideLightPreview();
                    lightPreview=new PopupWindow(previewLight(tab),dp(218),WRAP,false);
                    lightPreview.setTouchable(false);
                    lightPreview.showAsDropDown(v,0,dp(5));
                }
                return false;
            });
            tab.caption.setOnClickListener(v->{if(active!=tab)switchTo(tab);else compact(false);});
            tab.caption.setOnLongClickListener(v->{
                feedback();
                hideLightPreview();
                return v.startDragAndDrop(ClipData.newPlainText("VANTA","tab"),lightShadow(tab,v),tab,0);
            });
            chip.setOnDragListener((v,e)->{
                if(!(e.getLocalState() instanceof Tab from) || from.secret!=tab.secret || from.pinned!=tab.pinned)return false;
                switch(e.getAction()){
                    case DragEvent.ACTION_DRAG_ENTERED:
                    case DragEvent.ACTION_DRAG_EXITED:
                    case DragEvent.ACTION_DRAG_ENDED:
                        boolean hot=e.getAction()==DragEvent.ACTION_DRAG_ENTERED&&from!=tab;
                        v.setAlpha(hot?.68f:1);
                        if(motionEnabled())v.animate().scaleX(hot?.9f:1f).translationY(hot?-dp(2):0)
                            .setDuration(duration(145)).setInterpolator(GLIDE).start();
                        break;
                    case DragEvent.ACTION_DROP:
                        int to=tabs.indexOf(tab);
                        if(from!=tab && to>=0 && tabs.remove(from)){tabs.add(to,from);tabsView();save();feedback();}
                        break;
                }
                return true;
            });
            tab.caption.setOnTouchListener(new View.OnTouchListener(){
                float down;
                public boolean onTouch(View v,MotionEvent e){
                    if(e.getActionMasked()==MotionEvent.ACTION_DOWN) down=e.getRawY();
                    if(e.getActionMasked()==MotionEvent.ACTION_UP && e.getRawY()-down>dp(55)){switchTo(tab);groups();return true;}
                    return false;
                }
            });
            chip.setPadding(0,0,dp(2),0);
            chip.addView(tab.caption,flex());
            if(!tab.compactLight){
                ImageButton closeTab=button(R.drawable.close,tr("Close tab","Закрыть вкладку"),()->{
                    if(!motionEnabled()){close(tab);return;}
                    chip.animate().cancel();
                    chip.animate().scaleX(.62f).scaleY(.75f).alpha(0).setDuration(duration(125))
                        .setInterpolator(GLIDE).withEndAction(()->close(tab)).start();
                });
                closeTab.setPadding(dp(15),dp(15),dp(15),dp(15));
                closeTab.setColorFilter(tab==active?WHITE:0xffbbc9df);
                chip.addView(closeTab);
            }
            LinearLayout wrap=row(true);
            wrap.addView(chip,FILL,FILL);
            if(tab==active){
                tabPool=new GradientDrawable();
                tabPool.setOrientation(GradientDrawable.Orientation.TOP_BOTTOM);
                tabPool.setCornerRadius(dp(11));
                tabBeam=new GradientDrawable();
                tabBeam.setOrientation(GradientDrawable.Orientation.LEFT_RIGHT);
                beamTint=0;paintTabAccent();
                lightFill=new android.graphics.drawable.ClipDrawable(tabBeam,Gravity.LEFT,android.graphics.drawable.ClipDrawable.HORIZONTAL);
                android.graphics.drawable.LayerDrawable activeGlass=new android.graphics.drawable.LayerDrawable(
                    new android.graphics.drawable.Drawable[]{tabPool,lightFill});
                lightProgress(tab.loading && tab.page!=null?tab.page.getProgress():100);
                activeGlass.setLayerInset(0,dp(2),dp(3),dp(2),dp(3));
                activeGlass.setLayerHeight(1,dp(2));
                activeGlass.setLayerGravity(1,Gravity.BOTTOM|Gravity.FILL_HORIZONTAL);
                activeGlass.setLayerInset(1,dp(6),0,dp(6),dp(3));
                wrap.setBackground(activeGlass);
                if(switched&&motionEnabled()){
                    wrap.setAlpha(.68f);wrap.setScaleX(.77f);wrap.setPivotX(position<split?cardWidth:0);
                    wrap.animate().alpha(1).scaleX(1).setInterpolator(GLIDE).setDuration(duration(205)).start();
                }
            }
            (position++<split?strip:rightStrip).addView(wrap,cardWidth,FILL);
        }
        final int index=visible.indexOf(active);
        final Tab expected=active;
        tabHeader.addOnLayoutChangeListener(new View.OnLayoutChangeListener(){
          @Override public void onLayoutChange(View header,int l,int t,int r,int b,int oldL,int oldT,int oldR,int oldB){
            header.removeOnLayoutChangeListener(this);
            if(active!=expected||index<0)return;
            HorizontalScrollView side=index<split?rail:rightRail;
            View chip=index<split?strip.getChildAt(index):rightStrip.getChildAt(index-split);
            if(chip==null)return;
            int x=chip.getLeft()+(chip.getWidth()-side.getWidth())/2;
            if(motionEnabled())side.smoothScrollTo(x,0);else side.scrollTo(x,0);
          }
        });
    }
    // Never hold a live page in the undo stack. Only regular, detached tab metadata.
    private final ArrayList<Tab> lastBranch=new ArrayList<>();
    private int branchSelection;
    private Tab branchPlaceholder;

    private ArrayList<Tab> branch(Tab root){
        ArrayList<Tab> regular=new ArrayList<>();
        java.util.IdentityHashMap<Tab,Integer> indices=new java.util.IdentityHashMap<>();
        for(Tab t:tabs)if(!t.secret){indices.put(t,regular.size());regular.add(t);}
        ArrayList<Tab> result=new ArrayList<>();
        if(root!=null&&!indices.containsKey(root))return result;
        int[] parents=new int[regular.size()];
        for(int i=0;i<parents.length;i++)parents[i]=indices.getOrDefault(regular.get(i).parent,-1);
        for(int i:Relay.walk(parents,root==null?-1:indices.get(root)))result.add(regular.get(i));
        return result;
    }
    private void trails(){
        if(active.secret)return;
        ArrayList<Tab> forest=branch(null);
        ArrayList<String> labels=new ArrayList<>();
        java.util.IdentityHashMap<Tab,Integer> depths=new java.util.IdentityHashMap<>();
        for(Tab t:forest){
            int depth=depths.getOrDefault(t.parent,-1)+1;
            depths.put(t,depth);
            String indent="";
            for(int i=0;i<Math.min(5,depth);i++)indent+="   ";
            labels.add(indent+(depth==0?"":"↳  ")+(t==active?"●  ":t.pinned?"◆  ":"")+tabTitle(t));
        }
        AlertDialog.Builder b=new AlertDialog.Builder(this).setTitle("VANTA Trails")
            .setItems(labels.toArray(new String[0]),(d,n)->trailActions(forest.get(n)))
            .setNegativeButton(tr("Done","Готово"),null)
            .setPositiveButton(tr("New child","Дочерняя"),(d,n)->child(active));
        if(!lastBranch.isEmpty())b.setNeutralButton(tr("Restore","Вернуть"),(d,n)->restoreBranch());
        AlertDialog dialog=showMenu(b);
        dialog.getListView().setSelection(Math.max(0,forest.indexOf(active)-2));
    }
    private void child(Tab parent){
        if(active.secret || parent.secret || !tabs.contains(parent))return;
        Tab tab=new Tab();tab.group=parent.group;tab.parent=parent;
        tabs.add(tab);switchTo(tab);
    }
    private void trailActions(Tab tab){
        if(active.secret || tab.secret || !tabs.contains(tab))return;
        ArrayList<String> labels=new ArrayList<>();
        ArrayList<Runnable> tasks=new ArrayList<>();
        labels.add(tr("Open","Открыть"));tasks.add(()->switchTo(tab));
        if(tab.parent!=null){
            labels.add(tr("Return to parent","К родительской вкладке"));tasks.add(()->switchTo(tab.parent));
        }
        labels.add(tr("New child","Дочерняя"));tasks.add(()->child(tab));
        if(connect.paired()&&allowed(tab.url)){
            labels.add(tr("Send branch","Передать ветку"));tasks.add(()->connect.sendBranch(tab));
        }
        labels.add(tr("Close branch","Закрыть ветку"));tasks.add(()->{
            ArrayList<Tab> branch=branch(tab);
            showMenu(new AlertDialog.Builder(this).setTitle(tr("Close branch?","Закрыть ветку?"))
                .setMessage(tr("Tabs including pinned","Вкладок, включая закреплённые")+" · "+branch.size())
                .setNegativeButton(android.R.string.cancel,null)
                .setPositiveButton(tr("Close","Закрыть"),(d,n)->closeBranch(branch)));
        });
        showMenu(new AlertDialog.Builder(this).setTitle(tabTitle(tab))
            .setItems(labels.toArray(new String[0]),(d,n)->{if(!active.secret && tabs.contains(tab))tasks.get(n).run();})
            .setNegativeButton(tr("Back","Назад"),(d,n)->trails()));
    }
    private void closeBranch(ArrayList<Tab> branch){
        if(active.secret || branch.isEmpty() || !branch.equals(branch(branch.get(0))))return;
        lastBranch.clear();branchPlaceholder=null;
        branchSelection=Math.max(0,branch.indexOf(active));
        java.util.IdentityHashMap<Tab,Tab> copies=new java.util.IdentityHashMap<>();
        for(Tab old:branch){
            Tab copy=new Tab();
            copy.url=old.url;copy.title=old.title;copy.pinned=old.pinned;copy.group=old.group;
            copy.scrollY=old.page==null?old.scrollY:old.page.getScrollY();
            copy.parent=copies.getOrDefault(old.parent,old.parent);
            lastBranch.add(copy);copies.put(old,copy);
        }
        Tab target=branch.get(0).parent;
        tabs.removeAll(copies.keySet());
        for(Tab old:branch)dispose(old);
        if(copies.containsKey(active)){
            if(target==null)for(Tab t:tabs)if(!t.secret){target=t;break;}
            if(target==null){target=branchPlaceholder=new Tab();tabs.add(target);}
            switchTo(target);
        }else{tabsView();save();}
        trails();
    }
    private void restoreBranch(){
        if(active.secret || lastBranch.isEmpty())return;
        if(branchPlaceholder!=null && tabs.contains(branchPlaceholder) && branchPlaceholder.url.isEmpty()
                && branchPlaceholder.draft==null && !branchPlaceholder.pinned && branch(branchPlaceholder).size()==1){
            tabs.remove(branchPlaceholder);dispose(branchPlaceholder);
        }
        Tab head=lastBranch.get(0);
        if(!tabs.contains(head.parent))head.parent=null;
        Tab target=lastBranch.get(branchSelection);
        tabs.addAll(lastBranch);
        tabs.sort((a,b)->Boolean.compare(b.pinned,a.pinned));
        lastBranch.clear();branchPlaceholder=null;
        switchTo(target);
    }
    private void open() {
        Tab tab=new Tab();tab.secret=active.secret;tab.group=active.group;
        if(!active.secret && allowed(active.url))tab.parent=active;
        tabs.add(tab);
        switchTo(tab);
    }
    private void switchTo(Tab tab) {
        boolean changed=active!=null && active!=tab;
        leave36();unfocus();
        if(changed){
            if(active.page!=null){if(overviewWindow==null)capture(active);active.page.onPause();}
            if(active.secret&&!tab.secret)active.draft=null;
            active.idleSince=SystemClock.elapsedRealtime();
            feedback();
        }
        active=tab;scrollTravel=0;save();
        if(active.page!=null&&!isStopped) active.page.onResume();
        content.animate().cancel();content.setAlpha(1);
        content.setTranslationX(0);content.setTranslationY(0);
        content.setScaleX(1);content.setScaleY(1);
        display();
        if(changed&&tab.page!=null&&!tab.loading)reveal37(tab);
    }
    private void reveal37(Tab tab){
        if(active!=tab||isStopped||!flow36.isEmpty()||!motionEnabled()||!prefs.getBoolean("fade37",true))return;
        content.animate().cancel();
        content.setTranslationY(dp(5));content.setAlpha(.38f);
        content.animate().alpha(1).translationY(0).setDuration(ms37()).setInterpolator(GLIDE).start();
    }
    private void dispose(Tab tab) {
        if(flow36.contains(tab)){leave36();if(active!=tab&&active.page!=null)content.addView(active.page,FILL,FILL);}
        previews.remove(tab);
        if(tab.page==null) return;
        WebView web=tab.page;
        tab.page=null;
        if(web.getParent() instanceof ViewGroup) ((ViewGroup)web.getParent()).removeView(web);
        web.stopLoading();
        web.destroy();
    }
    private void close(Tab tab) {
        int i=tabs.indexOf(tab);
        if(i<0) return;
        if(!tab.secret){
            Tab snapshot=new Tab();snapshot.url=tab.url;snapshot.group=tab.group;snapshot.pinned=tab.pinned;
            closed.add(snapshot);if(closed.size()>12)closed.remove(0);
        }
        feedback();
        for(Tab child:tabs)if(child.parent==tab)child.parent=tab.parent;
        tabs.remove(i);
        dispose(tab);
        clearProfiles();
        if(tabs.isEmpty()){Tab blank=new Tab();tabs.add(blank);switchTo(blank);}
        else if(tab==active){
            ArrayList<Tab> same=visibleTabs();
            if(same.isEmpty() && !tab.secret){Tab blank=new Tab();tabs.add(blank);switchTo(blank);return;}
            Tab next=tabs.get(Math.min(i,tabs.size()-1));
            if(!same.isEmpty() && next.secret!=tab.secret)next=same.get(same.size()-1);
            switchTo(next);
        }
        else tabsView();
        save();
    }
    private void home() {
        if(active.url.isEmpty()) { unfocus();return; }
        for(Tab t:tabs) if(t.secret==active.secret && t.url.isEmpty()) { switchTo(t);return; }
        open();
    }
    private FrameLayout stage34;
    private Sky wallpaper34;
    private void underlay34(){
        if(wallpaper34!=null){stage34.removeView(wallpaper34);wallpaper34=null;}
        if(active.page==null&&!active.failed&&!active.secret&&finishIndex()!=2&&!prefs.getBoolean("oled",false)){
            root.setBackgroundColor(Color.TRANSPARENT);
            wallpaper34=new Sky();stage34.addView(wallpaper34,0,new FrameLayout.LayoutParams(FILL,FILL));
        }else root.setBackgroundColor(prefs.getBoolean("oled",false)?Color.BLACK:INK);
    }
    // Draw the two wings and tail from the actual launcher vector. No video or network asset.
    final class Launch34 extends View{
        private final android.graphics.drawable.Drawable v=getDrawable(R.drawable.mark).mutate();
        private final Paint ink=new Paint(Paint.ANTI_ALIAS_FLAG);
        float phase;
        private android.animation.ValueAnimator anim;
        private int lastWidth;
        private Shader glow;
        Launch34(){
            super(BrowserActivity.this);
            setContentDescription(tr("Skip intro","Пропустить заставку"));
            setClickable(true);setOnClickListener(t->dismiss());
        }
        void play(){
            anim=android.animation.ValueAnimator.ofFloat(0f,1f);
            anim.setDuration(Mirage.launchMillis(active!=null && allowed(active.url)));
            anim.setInterpolator(new android.view.animation.LinearInterpolator());
            anim.addUpdateListener(t->{phase=(float)t.getAnimatedValue();invalidate();if(phase>=1)dismiss();});
            anim.start();
        }
        void dismiss(){
            if(anim!=null){anim.removeAllUpdateListeners();anim.cancel();anim=null;}
            if(getParent() instanceof ViewGroup parent)parent.removeView(this);
        }
        @Override protected void onDetachedFromWindow(){
            if(anim!=null){anim.removeAllUpdateListeners();anim.cancel();anim=null;}
            super.onDetachedFromWindow();
        }
        private float ease(float start,float end){
            float f=Math.max(0,Math.min(1,(phase-start)/(end-start)));return f*f*(3-2*f);
        }
        @Override protected void onDraw(Canvas c){
            float x=getWidth()/2f,y=getHeight()*.47f;
            int side=Math.max(1,Math.min(dp(142),Math.round(getWidth()*.36f)));
            if(side!=lastWidth){lastWidth=side;glow=new RadialGradient(0,0,side*1.95f,
                new int[]{0xff484783,0xff1a203e,0xff080a14},null,Shader.TileMode.CLAMP);}
            setAlpha(1-ease(.84f,1));
            c.drawColor(0xff080a14);c.translate(x,y);
            ink.setShader(glow);c.drawRect(-x,-y,x,getHeight()-y,ink);ink.setShader(null);
            float join=ease(.03f,.38f),flare=ease(.32f,.72f);
            c.save();float scale=.78f+.22f*join+.06f*flare;c.scale(scale,scale);
            ink.setStyle(Paint.Style.STROKE);ink.setStrokeWidth(dp(1));
            ink.setColor(Color.argb((int)(86*join*(1-flare)),186,222,255));
            c.drawCircle(0,0,side*(.42f+.61f*flare),ink);ink.setStyle(Paint.Style.FILL);
            v.setBounds(-side/2,-side/2,side/2,side/2);
            for(int i=-1;i<=1;i++){
                c.save();
                float amount=i==0?ease(.18f,.46f):join;
                c.translate(i*side*.5f*(1-amount),side*(i==0?.4f:-.15f)*(1-amount));
                if(i==0)c.clipRect(-side,side*.114f,side,side);
                else c.clipRect(i<0?-side:0,-side,i<0?0:side,side*.114f);
                v.setAlpha((int)(255*amount));v.draw(c);c.restore();
            }
            float glint=(float)Math.sin(Math.PI*flare);
            ink.setColor(Color.argb((int)(206*glint),210,244,255));
            float px=side*(flare-.5f);c.drawCircle(px,-side*.1f,dp(2),ink);
            ink.setAlpha((int)(90*glint));c.drawRect(px-side*.34f,-side*.1f,px+side*.34f,-side*.1f+1,ink);
            c.restore();
            ink.setColor(Color.argb((int)(245*ease(.32f,.55f)),242,249,255));
            ink.setTextAlign(Paint.Align.CENTER);ink.setTypeface(Typeface.DEFAULT_BOLD);
            ink.setTextSize(dp(21));ink.setLetterSpacing(.24f);
            c.drawText("VANTA",0,side*.76f+dp(8)*(1-ease(.32f,.55f)),ink);
        }
    }
    private void display() {leave36();underlay34();clearMini();updateIndicator();updateGlass();island.setVisibility(View.GONE);
        compact(false);
        if(active.secret)getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
        address.setImportantForAutofill(active.secret?View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS:View.IMPORTANT_FOR_AUTOFILL_AUTO);
        address.setImeOptions(EditorInfo.IME_ACTION_GO|EditorInfo.IME_FLAG_NO_EXTRACT_UI|(active.secret?EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING:0));
        boolean covered=focusCover36;focusCover36=barred36(active.url);
        if(focusCover36){
            tabsView();sync();content.removeAllViews();
            if(active.page!=null)active.page.onPause();
            LinearLayout paused=row(true);paused.setBackgroundColor(INK);
            paused.addView(text(tr("Focus","Фокус"),24,MINT),FILL,dp(56));
            paused.addView(text(tr("Site paused","Доступ приостановлен"),15,WHITE),FILL,dp(48));
            paused.addView(chip34(tr("Stop all","Остановить всё"),true,this::end36),dp(205),dp(48));
            content.addView(paused,FILL,FILL);return;
        }
        if(covered&&active.page!=null&&!isStopped)active.page.onResume();
        if(active.page==null && !active.failed && allowed(active.url)){visit(active.url);return;}
        tabsView();
        if(!address.hasFocus() && !TextUtils.equals(address.getText(),active.url))
            address.setText(active.url);
        if(active.page!=null && !active.failed && active.page.getParent()==content){
            sync();
            return;
        }
        content.removeAllViews();
        homeUpdate=null;
        if(active.page!=null && !active.failed) {
            content.addView(active.page,FILL,FILL);
        } else {
            LinearLayout home=row(true);
            home.setPadding(dp(18),dp(3),dp(18),dp(32));
            LinearLayout brand=row(false);brand.setGravity(Gravity.END|Gravity.CENTER_VERTICAL);
            if(!active.secret){
                if(prefs.contains("glide.inbox")){
                    TextView inbox=text(tr("Inbox","Входящие"),14,MINT);
                    inbox.setPadding(dp(13),0,dp(13),0);inbox.setBackground(lens(24,MINT,225));
                    inbox.setOnClickListener(v->connect.inbox());
                    brand.addView(inbox,WRAP,dp(44));
                }
                homeUpdate=text(tr("↑ Update","↑ Обновить"),14,MINT);
                homeUpdate.setPadding(dp(16),0,dp(16),0);homeUpdate.setBackground(lens(24,MINT,225));
                homeUpdate.setOnClickListener(v->openUpdate());
                homeUpdate.setVisibility(hasUpdate()?View.VISIBLE:View.GONE);
                brand.addView(homeUpdate,WRAP,dp(44));
            }
            home.addView(brand,wide?dp(550):FILL,WRAP);
            TextView subtitle=text(active.failed?tr("Page unavailable","Страница недоступна"):(active.secret?tr("PRIVATE","ПРИВАТНАЯ") :"LUMEN"),12,MINT);
            if(!active.failed)subtitle.setLetterSpacing(.34f);
            if(active.failed || active.secret)home.addView(subtitle,WRAP,dp(28));
            if(!active.failed && !active.secret && prefs.getBoolean("tiles",true)){
                shortcuts(home);
                LinearLayout shortcuts=row(false);
                shortcuts.setPadding(dp(5),dp(4),dp(5),dp(4));
                shortcuts.setBackground(lens(26,MINT,110));
                String[] titles={"↓  Prisma","↗  Link",tr("Files","Файлы")};
                Runnable[] routes={this::direct34,connect::show,this::folders39};
                for(int i=0;i<titles.length;i++){
                    int index=i;
                    TextView item=chip34(titles[i],false,()->{if(!active.secret)routes[index].run();});
                    item.setBackground(pill(0x04000000,21));
                    item.setContentDescription(new String[]{"Prisma","Link",tr("Files","Файлы")}[i]);
                    shortcuts.addView(item,flex());
                }
                home.addView(shortcuts,new LinearLayout.LayoutParams(wide?dp(360):FILL,dp(54)));
            }
            if(!active.failed && !active.secret && prefs.getBoolean("recent23",false)&&!history.isEmpty()){
                LinearLayout list=row(true);
                list.setBackground(lens(23,MINT,165));list.setPadding(dp(14),dp(10),dp(14),dp(10));
                list.addView(text(tr("Recently visited","Недавние сайты"),16,WHITE),FILL,dp(30));
                for(String link:history.subList(0,Math.min(history.size(),3))){
                    TextView line=text(Uri.parse(link).getHost()+"  ↗",15,WHITE);
                    line.setOnClickListener(v->visit(link));list.addView(line,FILL,dp(44));
                }
                home.addView(list,wide?dp(550):FILL,WRAP);
            }
            TextView action=text(active.failed?tr("Try again","Повторить"):tr("Search the web","Начать поиск"),16,MINT);
            if(!active.failed){
                View gap=new View(this);
                home.addView(gap,new LinearLayout.LayoutParams(FILL,dp(28),1f));
                action.setCompoundDrawablesRelativeWithIntrinsicBounds(R.drawable.find,0,0,0);
                action.setCompoundDrawablePadding(dp(12));
                action.setGravity(Gravity.CENTER_VERTICAL|Gravity.START);
            }
            action.setTextColor(WHITE);
            action.setBackground(lens(28,MINT,192));
            action.setPadding(dp(18),0,dp(18),0);
            action.setOnClickListener(v->{if(active.failed) visit(active.url);else focusAddress();});
            LinearLayout.LayoutParams button=new LinearLayout.LayoutParams(dp(214),dp(48));
            button.topMargin=dp(16);
            home.addView(action,button);
            if(!active.failed){
                TextView customize=text(tr("Edit","Изменить"),15,WHITE);
                customize.setOnClickListener(v->preferences());
                customize.setBackground(lens(24,MINT,188));
                LinearLayout.LayoutParams edit=new LinearLayout.LayoutParams(dp(116),dp(44));edit.topMargin=dp(12);
                home.addView(customize,edit);
            }
            ScrollView scroll=new ScrollView(this);scroll.setFillViewport(true);scroll.addView(home,FILL,WRAP);
            content.addView(scroll,FILL,FILL);
        }
        sync();
    }
    private void sync() {
        WebView w=active.page;
        if(!address.hasFocus() && !TextUtils.equals(address.getText(),active.url))
            address.setText(active.url);
        enabled(back,w!=null && w.canGoBack());
        enabled(next,w!=null && w.canGoForward());
        enabled(star,w!=null && !active.secret);
        star.setImageResource(!active.secret && marks.contains(active.url)?R.drawable.saved:R.drawable.star);
        star.setColorFilter(!active.secret && marks.contains(active.url)?MINT:WHITE);
        enabled(refresh,address.hasFocus() || w!=null || active.failed);
        refresh.setImageResource(address.hasFocus() || active.loading?R.drawable.close:R.drawable.reload);
        progress.setVisibility(active.loading?View.VISIBLE:View.INVISIBLE);
        progress.setProgress(w==null?0:w.getProgress());
        lightProgress(active.loading && w!=null?w.getProgress():100);
    }

    private static boolean allowed(String url) {
        if(url==null) return false;
        Uri u=Uri.parse(url);
        return "https".equalsIgnoreCase(u.getScheme()) && !TextUtils.isEmpty(u.getHost())
                && u.getUserInfo()==null && url.indexOf('\\')<0;
    }
    private void addressActions(){
        if(active.secret)return;
        String link=active.url;
        String[] actions={tr("Paste and go","Вставить и перейти"),tr("Copy address","Скопировать адрес"),
            tr("Copy without tracking tags","Скопировать без меток"),tr("Share link","Поделиться ссылкой")};
        showMenu(new AlertDialog.Builder(this).setTitle(tr("Address","Адрес"))
            .setItems(java.util.Arrays.copyOf(actions,allowed(link)?4:1),(d,index)->{
                if(active.secret)return;
                if(index==3){shareLink(link);return;}
                android.content.ClipboardManager clipboard=getSystemService(android.content.ClipboardManager.class);
                if(index==0){
                    ClipData data=clipboard.getPrimaryClip();
                    CharSequence input=data==null||data.getItemCount()==0?null:data.getItemAt(0).getText();
                    if(TextUtils.isEmpty(input)){flash(tr("No text to paste","Нет текста для вставки"));return;}
                    submit(input.toString());
                }else{
                    String url=index==1?link:Mirage.cleanLink(link);
                    clipboard.setPrimaryClip(ClipData.newPlainText("VANTA",url));
                    if(Build.VERSION.SDK_INT<33)flash(tr("Link copied","Ссылка скопирована"));
                }
            }));
    }
    private void submit(String input) {
        String s=input.trim();
        if(s.isEmpty())return;
        int split=s.indexOf(' ');
        String shortcut=split>0?Mirage.shortcut(s.substring(0,split)):null;
        if(shortcut!=null){visit(shortcut+Uri.encode(s.substring(split+1).trim()));return;}
        if(!s.matches("(?s).*\\s.*") && (s.contains(".") || s.contains("://") || s.matches("^[a-zA-Z][\\w+.-]*:.*"))) {
            if(!s.contains("://") && !s.matches("^[a-zA-Z][\\w+-]*:.*")) s="https://"+s;
            if(!allowed(s)) {
                address.setError(tr("Enter an HTTPS address","Укажите адрес HTTPS"));
                return;
            }
        } else s=searches[prefs.getInt("engine",0)]+Uri.encode(s);
        visit(s);
    }
    private void visit(String url) {
        if(!allowed(url)) return;
        if(barred36(url)){flash(tr("Focus · site paused","Фокус · сайт на паузе"));return;}
        leave36();
        boolean submitted=address.hasFocus();
        unfocus();
        Tab tab=active;
        if(submitted)tab.draft=null;
        tab.failed=false;
        tab.loading=true;
        tab.url=url;
        tab.title="";
        if(tab.page==null) tab.page=buildPage(tab);
        if(tab.page.getParent()==null) display();
        tab.page.loadUrl(url);
        sync();
    }
    @SuppressWarnings("SetJavaScriptEnabled")
    private WebView buildPage(Tab tab) {
        WebView web=new WebView(this);
        if(tab.secret){
            if(secretProfile==null)secretProfile="pulse-private-"+java.util.UUID.randomUUID();
            WebViewCompat.setProfile(web,secretProfile);
            web.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        }else web.setDownloadListener((u,a,d,m,l)->{if(tab==active)download(u,a,d,m,l);});
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setSupportMultipleWindows(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setOnLongClickListener(v->{
            WebView.HitTestResult hit=web.getHitTestResult();
            if(tab!=active||tab.secret||hit==null)return false;
            String value=hit.getExtra();
            if(hit.getType()==WebView.HitTestResult.IMAGE_TYPE){
                photoMenu(value,null);
                return true;
            }
            if(hit.getType()==WebView.HitTestResult.SRC_IMAGE_ANCHOR_TYPE){
                Handler handler=new Handler(Looper.getMainLooper(),m->{
                    if(tab==active&&tab.page==web&&web.isAttachedToWindow())
                        photoMenu(m.getData().getString("src"),value);
                    return true;
                });
                web.requestFocusNodeHref(handler.obtainMessage());
                return true;
            }
            if(hit.getType()!=WebView.HitTestResult.SRC_ANCHOR_TYPE||!allowed(value))return false;
            preview(value);return true;
        });
        web.setOnScrollChangeListener((v,x,y,oldX,oldY)->{
            if(tab==active&&!tab.secret&&!isStopped&&y!=oldY&&prefs.getBoolean("reflect37",true)){
                timer.removeCallbacks(reflectAfter37);timer.postDelayed(reflectAfter37,220);
            }
            if(tab!=active || !web.isShown()||!prefs.getBoolean("cinema36",true))return;
            int delta=y-oldY;
            if(Integer.signum(scrollTravel)!=Integer.signum(delta))scrollTravel=0;
            scrollTravel+=delta;
            if(y<dp(28)||scrollTravel < -dp(14)){compact(false);scrollTravel=0;}
            else if(y>dp(90)&&scrollTravel>dp(24)){compact(true);scrollTravel=0;}
        });
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean onRenderProcessGone(WebView view,android.webkit.RenderProcessGoneDetail detail){
                if(tab.page==view){
                    tab.page=null;tab.failed=true;tab.loading=false;
                    previews.remove(tab);
                    if(view.getParent() instanceof ViewGroup)((ViewGroup)view.getParent()).removeView(view);
                    view.destroy();
                    if(active==tab||flow36.contains(tab))content.post(()->{if(tab.failed&&(active==tab||flow36.contains(tab)))display();});
                }
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest request){
                String h=request.getUrl().getHost();
                if(!shield || tab.except || request.isForMainFrame() || h==null)return null;
                h=h.toLowerCase(Locale.ROOT);
                for(String domain:extraHosts)if(!domain.isEmpty() && (h.equals(domain)||h.endsWith("."+domain)))
                    return intercept(tab);
                for(String domain:blocked)if(h.equals(domain)||h.endsWith("."+domain))
                    return intercept(tab);
                return null;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r) {
                if(r.isForMainFrame()&&barred36(r.getUrl().toString())){flash(tr("Focus · site paused","Фокус · сайт на паузе"));return true;}
                return r.isForMainFrame() && !allowed(r.getUrl().toString());
            }
            @Override public void onPageStarted(WebView w,String url,Bitmap favicon) {
                if(w!=tab.page || !allowed(url)) return;
                if(barred36(url)){w.stopLoading();tab.url=url;tab.loading=false;tick36.run();return;}
                tab.language35="";tab.media35=false;tab.accent=MINT;if(active==tab)updateGlass();
                tab.except=!tab.secret&&prefs.getBoolean("except:"+EclipseVault.site(url),false);previews.remove(tab);
                tab.url=url;
                tab.failed=false;
                tab.loading=true;
                tab.title="";
                if(tab.caption!=null)tab.caption.setText(caption(tab));
                if(active==tab) sync();
            }
            @Override public void onPageCommitVisible(WebView w,String url){
                if(tab.page==w&&url!=null&&url.equals(w.getUrl())&&!tab.failed)reveal37(tab);
            }
            @Override public void onPageFinished(WebView w,String url) {
                if(w!=tab.page) return;
                tab.loading=false;record(tab,url);
                if(!tab.secret)w.evaluateJavascript("(document.documentElement.lang||'').slice(0,12)",raw->{
                    if(tab.page==w&&url.equals(w.getUrl())&&raw!=null&&raw.matches("\"[a-zA-Z]{2,3}([_-][a-zA-Z0-9-]+)?\""))
                        tab.language35=raw.substring(1,raw.length()-1);
                });
                if(!tab.resumeUrl.isEmpty()){
                    boolean matches=tab.resumeUrl.equals(url)&&url.equals(w.getUrl())&&!tab.secret;
                    tab.resumeUrl="";
                    if(matches)w.evaluateJavascript("(()=>{scrollTo(0,Math.max(0,document.documentElement.scrollHeight-innerHeight)*"+tab.resumeRatio+");const v=document.querySelector('video');if(v&&"+tab.resumeTime+">0)v.currentTime="+tab.resumeTime+"})()",null);
                }
                if(!tab.secret&&!tab.except&&prefs.getBoolean("cookies",false))w.evaluateJavascript("(()=>{const e=document.querySelector('#onetrust-reject-all-handler,#CybotCookiebotDialogBodyButtonDecline,#didomi-notice-disagree-button');if(e?.tagName==='BUTTON'&&e.offsetWidth&&e.offsetHeight&&!e.disabled&&!e.form)e.click()})()",null);
                reflect36(tab,w,url);
                if(tab.scrollY>0){int y=tab.scrollY;tab.scrollY=0;w.post(()->{if(tab.page==w)w.scrollTo(0,y);});}
                if(active==tab) sync();
            }
            @Override public void doUpdateVisitedHistory(WebView w,String url,boolean reload) {
                if(w!=tab.page || !allowed(url)) return;
                tab.url=url;
                if(active==tab) sync();
            }
            @Override public void onReceivedError(WebView w,WebResourceRequest r,WebResourceError error) {
                if(w!=tab.page || !r.isForMainFrame()) return;
                tab.failed=true;
                tab.loading=false;
                if(active==tab) display();
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onShowCustomView(View view,CustomViewCallback callback){
                if(active!=tab||tab.page!=web||movie!=null||isFinishing()){
                    callback.onCustomViewHidden();return;
                }
                Dialog player=new Dialog(BrowserActivity.this,android.R.style.Theme_Black_NoTitleBar_Fullscreen);
                TextView hint=text("",17,WHITE);
                hint.setBackground(lens(26,MINT,208));hint.setVisibility(View.INVISIBLE);
                Runnable clearHint=()->hint.setVisibility(View.INVISIBLE);
                boolean animate=!eco()&&android.animation.ValueAnimator.areAnimatorsEnabled();
                // Only claim a deliberate downward pull in the middle, away from player controls.
                FrameLayout theater=new FrameLayout(BrowserActivity.this){
                    long tap;
                    float lastX,lastY;boolean pulling,canPull;
                    @Override public boolean onInterceptTouchEvent(MotionEvent e){
                        if(e.getActionMasked()==MotionEvent.ACTION_DOWN){
                            float x=e.getX(),y=e.getY();long now=e.getEventTime();
                            pulling=false;canPull=x>getWidth()*.30f && x<getWidth()*.70f && y>getHeight()*.20f && y<getHeight()*.62f;
                            boolean edge=(x<getWidth()*.30f||x>getWidth()*.70f)&&y>getHeight()*.20f&&y<getHeight()*.77f;
                            if(edge&&tap>0&&now-tap<ViewConfiguration.getDoubleTapTimeout()&&Math.hypot(x-lastX,y-lastY)<dp(48)){
                                tap=0;
                                String delta=x<getWidth()/2?"-10":"+10";
                                if(tab.page==web&&tab==active)web.evaluateJavascript("(()=>{const v=document.querySelector('video');if(!v||!Number.isFinite(v.duration))return false;v.currentTime=Math.max(0,Math.min(v.duration,v.currentTime+("+delta+")));return true})()",ok->{
                                    if(movie!=player||!"true".equals(ok))return;
                                    hint.setText(delta+tr(" s"," с"));hint.setVisibility(View.VISIBLE);
                                    hint.removeCallbacks(clearHint);hint.postDelayed(clearHint,650);
                                });
                                return true;
                            }
                            tap=edge?now:0;lastX=x;lastY=y;
                        }else if(e.getPointerCount()>1){canPull=false;tap=0;}
                        else if(e.getActionMasked()==MotionEvent.ACTION_MOVE){
                            float dy=e.getY()-lastY,dx=Math.abs(e.getX()-lastX);
                            if(Math.hypot(dx,dy)>dp(16))tap=0;
                            if(dx>dp(22) || dy< -dp(12))canPull=false;
                            if(canPull && dy>dp(28) && dy>2*dx){
                                pulling=true;view.animate().cancel();return true;
                            }
                        }
                        return false;
                    }
                    @Override public boolean onTouchEvent(MotionEvent e){
                        if(!pulling)return true;
                        int action=e.getActionMasked();
                        float dy=Math.max(0,e.getY()-lastY);
                        if(action==MotionEvent.ACTION_MOVE){
                            if(animate)view.setTranslationY(dy*.65f);
                        }else if(action==MotionEvent.ACTION_UP || action==MotionEvent.ACTION_CANCEL || action==MotionEvent.ACTION_POINTER_DOWN){
                            pulling=false;
                            if(action==MotionEvent.ACTION_UP && dy>Math.max(dp(72),getHeight()*.18f))player.dismiss();
                            else view.animate().translationY(0).setDuration(animate?160:0).start();
                        }
                        return true;
                    }
                };
                theater.addView(view,FILL,FILL);
                theater.addView(hint,new FrameLayout.LayoutParams(dp(96),dp(48),Gravity.CENTER));
                player.setContentView(theater,new ViewGroup.LayoutParams(FILL,FILL));
                player.setOnDismissListener(d->{
                    hint.removeCallbacks(clearHint);view.animate().cancel();view.setTranslationY(0);
                    if(movie==player)movie=null;
                    if(view.getParent() instanceof ViewGroup parent)parent.removeView(view);
                    callback.onCustomViewHidden();
                });
                player.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                if(tab.secret)player.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
                movie=player;
                player.show();
                Window window=player.getWindow();
                if(window!=null){
                    window.setLayout(FILL,FILL);
                    window.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY|View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);
                }
            }
            @Override public void onHideCustomView(){if(movie!=null&&tab==active)movie.dismiss();}
            @Override public void onProgressChanged(WebView w,int value) {
                if(active==tab && w==tab.page){progress.setProgress(value);lightProgress(value);}
            }
            @Override public void onReceivedTitle(WebView w,String title) {
                if(w!=tab.page || title==null) return;
                tab.title=title;
                if(tab.caption!=null)tab.caption.setText(caption(tab));
            }
        });
        return web;
    }

    private void toggle(String url) {
        if(active.secret || !allowed(url))return;
        if(!marks.remove(url)) marks.add(0,url);
        prefs.edit().putString("marks",new JSONArray(marks).toString()).apply();
        sync();
    }
    private void bookmarks() {
        if(active.secret){flash(tr("Unavailable in private tabs","Недоступно в приватных вкладках"));return;}
        AlertDialog.Builder builder=new AlertDialog.Builder(this).setTitle(tr("Bookmarks","Закладки"));
        if(marks.isEmpty()) builder.setMessage(tr("No bookmarks yet","Закладок пока нет"));
        else builder.setItems(marks.toArray(new String[0]),(d,i)->visit(marks.get(i)));
        builder.setNegativeButton(tr("Close","Закрыть"),null).show();
    }
    private void goBack() {
        if(!flow36.isEmpty()){display();return;}
        if(address.hasFocus()) cancelEdit();
        else if(active.page!=null && active.page.canGoBack()) {
            if(active.failed) { active.failed=false;display(); }
            active.page.goBack();
        } else if(tabs.size()>1) close(active);
        else if(!active.url.isEmpty()) close(active);
        else finish();
    }
    private Dialog movie;
    @Override public void onBackPressed() { if(movie!=null)movie.dismiss();else goBack(); }
    @Override protected void onPause() {
        unregisterReceiver(power35);
        for(Tab t:flow36)if(t!=active&&t.page!=null)t.page.onPause();
        timer.removeCallbacks(wallClock);timer.removeCallbacks(tick36);
        if(active!=null && active.page!=null) active.page.onPause();
        connect.onVisibility(false);
        timer.removeCallbacks(poll);timer.removeCallbacks(cleanup);save();super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        registerReceiver(power35,new IntentFilter(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED));
        isStopped=false;connect.onVisibility(true);rate();restartIsland();checkUpdate(false);timer.removeCallbacks(cleanup);timer.postDelayed(cleanup,30000);
        scheduleWallpaper();
        for(Tab t:flow36)if(t!=active&&t.page!=null)t.page.onResume();
        tick36.run();
        if(active!=null && active.page!=null&&!focusCover36) active.page.onResume();
        for(Sky sky:skyViews)sky.invalidate();
    }
    @Override protected void onDestroy() { timer.removeCallbacks(tick36);leave36();connect.reset();if(movie!=null)movie.dismiss();artwork.shutdownNow();clearMini();timer.removeCallbacks(poll);
        timer.removeCallbacks(cleanup);
        if(overviewWindow!=null)overviewWindow.dismiss();
        if(privatePopup!=null)privatePopup.dismiss();
        for(Tab tab:tabs) dispose(tab);
        super.onDestroy();
    }

    private final ArrayList<String> history=new ArrayList<>();
    private boolean profiles;
    private String secretProfile;
    private final String[] engines={"DuckDuckGo","Google","Bing"};
    private final String[] searches={"https://duckduckgo.com/?q=","https://www.google.com/search?q=","https://www.bing.com/search?q="};
    private final String[] blocked={"doubleclick.net","googlesyndication.com","google-analytics.com","hotjar.com","adnxs.com","clarity.ms","scorecardresearch.com","mc.yandex.ru","adsrvr.org","adfox.ru","connect.facebook.net","adservice.google.com","criteo.com","taboola.com","outbrain.com"};
    private volatile boolean shield;
    private void restore() {
        shield=prefs.getBoolean("shield",true);
        profiles=WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE);
        clearProfiles();
        try {
            JSONArray h=new JSONArray(prefs.getString("history","[]"));
            for(int i=0;i<h.length();i++) if(allowed(h.optString(i)))history.add(h.optString(i));
            JSONArray a=new JSONArray(prefs.getString("tabs","[]"));
            Tab[] restored=new Tab[a.length()];
            for(int i=0;i<a.length();i++) {
                JSONObject o=a.optJSONObject(i);
                if(o==null) continue;
                if(!allowed(o.optString("url"))) continue;
                Tab tab=new Tab();
                tab.url=o.optString("url");tab.title=o.optString("title");tab.group=o.optString("group");tab.pinned=o.optBoolean("pin");
                restored[i]=tab;tabs.add(tab);
            }
            int[] parents=new int[a.length()];
            for(int i=0;i<parents.length;i++){
                int parent=restored[i]==null?-1:a.getJSONObject(i).optInt("parent",-1);
                parents[i]=parent>=0 && parent<restored.length && parent!=i && restored[parent]!=null?parent:-1;
            }
            // Ignore cyclic references from corrupted preferences.
            for(int i:Relay.walk(parents,-1))if(parents[i]>=0)restored[i].parent=restored[parents[i]];
        } catch(JSONException ignored) {}
        if(tabs.isEmpty())tabs.add(new Tab());
        active=tabs.get(Math.min(tabs.size()-1,Math.max(0,prefs.getInt("current",0))));
    }
    private void clearProfiles(){
        if(!profiles)return;
        for(Tab tab:tabs)if(tab.secret)return;
        secretProfile=null;
        try{
            ProfileStore store=ProfileStore.getInstance();
            for(String name:store.getAllProfileNames())if(name.startsWith("pulse-private-"))store.deleteProfile(name);
        }catch(RuntimeException ignored){ /* retry stale names on the next launch */ }
    }
    private void save(){
        try{
            JSONArray a=new JSONArray();
            int current=prefs.getInt("current",0);
            java.util.IdentityHashMap<Tab,Integer> indices=new java.util.IdentityHashMap<>();
            for(Tab t:tabs)if(!t.secret && allowed(t.url))indices.put(t,indices.size());
            for(Tab t:tabs)if(indices.containsKey(t)){
                if(t==active)current=a.length();
                a.put(new JSONObject().put("url",t.url).put("title",TextUtils.substring(t.title,0,Math.min(256,t.title.length()))).put("group",t.group).put("pin",t.pinned).put("parent",indices.getOrDefault(t.parent,-1)));
            }
            current=Math.max(0,Math.min(current,a.length()-1));
            prefs.edit().putString("tabs",a.toString()).putInt("current",current).apply();
        }catch(JSONException ignored){}
    }
    private void record(Tab tab,String url){
        if(tab.secret || tab.failed || !allowed(url))return;
        history.remove(url);history.add(0,url);
        while(history.size()>200)history.remove(history.size()-1);
        prefs.edit().putString("history",new JSONArray(history).toString()).apply();
        save();
    }
    private void flash(String message){Toast.makeText(this,message,Toast.LENGTH_SHORT).show();}
    private String buildTag;
    private TextView menuButton,homeUpdate;
    private String offeredUpdate="";
    private boolean checkingUpdate;
    private int updateCheckId;

    private boolean hasUpdate(){
        return !active.secret && Mirage.newer(offeredUpdate,buildTag);
    }
    private void updateIndicator(){
        if(menuButton==null)return;
        boolean ready=hasUpdate();
        if(homeUpdate!=null)homeUpdate.setVisibility(ready?View.VISIBLE:View.GONE);
        menuButton.setText(ready?"↑":"⋯");
        menuButton.setTextColor(ready?MINT:WHITE);
        menuButton.setBackground(ready?lens(26,MINT,245):softPress());
        menuButton.setContentDescription(ready?tr("Menu · Update ","Меню · Обновить до ")+offeredUpdate:tr("Menu","Меню"));
    }
    private void checkUpdate(boolean manual){
        if(active.secret || checkingUpdate || isStopped || isFinishing() || isDestroyed() || buildTag.isEmpty())return;
        if(!manual && !Mirage.due(System.currentTimeMillis(),prefs.getLong("updateChecked",0),
                prefs.getBoolean("releaseChecks",false),active.secret))return;
        checkingUpdate=true;
        if(!manual)prefs.edit().putLong("updateChecked",System.currentTimeMillis()).apply();
        int check=++updateCheckId;
        if(manual)flash(tr("Checking GitHub…","Проверяем GitHub…"));
        java.util.concurrent.CompletableFuture.supplyAsync(()->{
            try{return MirageUpdates.check(buildTag);}catch(Exception failed){return "";}
        }).thenAccept(result->runOnUiThread(()->{
            if(isDestroyed() || isFinishing() || check!=updateCheckId)return;
            checkingUpdate=false;
            if(active.secret || !manual && !prefs.getBoolean("releaseChecks",false))return;
            if(result.isEmpty()){
                if(manual&&!isStopped)flash(tr("Could not check GitHub. Try again later.","Не удалось проверить GitHub. Попробуйте позже."));
                return;
            }
            offeredUpdate=Mirage.newer(result,buildTag)?result:"";
            if(prefs.getBoolean("releaseChecks",false))
                prefs.edit().putLong("updateChecked",System.currentTimeMillis()).putString("updateTag",offeredUpdate).apply();
            updateIndicator();
            if(manual&&!isStopped){
                if(hasUpdate())openUpdate();
                else flash(tr("VANTA is up to date","Установлена последняя версия VANTA"));
            }
        }));
    }
    private void openUpdate(){
        if(!hasUpdate())return;
        String tag=offeredUpdate;
        showMenu(new AlertDialog.Builder(this).setTitle("VANTA  ·  "+tag)
            .setMessage(tr("Open the official release on GitHub and choose the Android APK. Android will ask before installing.",
                "Откройте релиз на GitHub и выберите APK для Android. Система запросит подтверждение установки."))
            .setPositiveButton(tr("Open GitHub","Открыть GitHub"),(d,n)->{
                if(!active.secret && tag.equals(offeredUpdate)){open();visit(Mirage.RELEASES+"tag/"+tag);}
            }).setNegativeButton(tr("Later","Позже"),null));
    }
    private void updatePreferences(){
        if(active.secret)return;
        LinearLayout body=row(true);
        body.setPadding(dp(20),dp(10),dp(20),0);
        Switch toggle=new Switch(this);
        toggle.setText(tr("Check GitHub daily","Проверять GitHub ежедневно"));
        toggle.setTextSize(16);toggle.setTextColor(WHITE);
        toggle.setChecked(prefs.getBoolean("releaseChecks",false));
        toggle.setOnCheckedChangeListener((v,enabled)->{
            prefs.edit().putBoolean("releaseChecks",enabled).remove("updateTag").remove("updateChecked").apply();
            offeredUpdate="";checkingUpdate=false;updateCheckId++;updateIndicator();
            if(enabled)checkUpdate(false);
        });
        body.addView(toggle,FILL,dp(54));
        TextView info=text(tr("Checks public releases while using normal tabs. No browsing history is sent. Installation is always manual.",
                "Проверка идёт в обычных вкладках. История не отправляется. Установка только вручную."),14,0xffc7cfda);
        info.setSingleLine(false);info.setGravity(Gravity.START);body.addView(info,FILL,WRAP);
        showMenu(new AlertDialog.Builder(this).setTitle( "HyperGlass  ·  "+buildTag).setView(body)
            .setPositiveButton(hasUpdate()?tr("Update","Обновить"):tr("Check now","Проверить"),(d,n)->{
                if(hasUpdate())openUpdate();else if(checkingUpdate)flash(tr("Checking GitHub…","Проверяем GitHub…"));else checkUpdate(true);
            }).setNegativeButton(tr("Done","Готово"),null));
    }
    private byte[] pendingProject;
    private static final int OPEN_PROJECT=3331, SAVE_PROJECT=3332;
    private Workspace33 projectNow(){
        Workspace33 project=new Workspace33();
        if(!active.secret)for(Tab t:tabs)project.collect(t.url,t.group,t.pinned,t.secret);
        return project;
    }
    private JSONArray timeArchive(){
        try{return new JSONArray(prefs.getString(Workspace33.KEY,"[]"));}
        catch(Exception invalid){return new JSONArray();}
    }
    private TextView timeText(String value,int sp,int color){
        TextView label=text(value,sp,color);
        label.setSingleLine(false);label.setEllipsize(null);
        label.setGravity(Gravity.START|Gravity.CENTER_VERTICAL);
        label.setPadding(dp(10),dp(6),dp(10),dp(6));
        return label;
    }
    private void timeMachine(){
        if(active.secret)return;
        JSONArray list=timeArchive();
        Workspace33 current=projectNow();
        LinearLayout body=row(true);body.setGravity(Gravity.START);body.setPadding(dp(14),dp(8),dp(14),dp(4));
        body.addView(timeText(tr("CURRENT TABS","ТЕКУЩИЕ ВКЛАДКИ")+"   ·   "+current.pages.size(),12,MINT),FILL,WRAP);
        EditText name=new EditText(this);
        name.setHint(tr("Snapshot name","Название снимка"));name.setSingleLine();name.setTextSize(15);
        name.setTextColor(WHITE);name.setHintTextColor(0xffa5abc0);
        name.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
        name.setFilters(new InputFilter[]{new InputFilter.LengthFilter(44)});
        name.setPadding(dp(12),0,dp(12),0);name.setBackground(pill(0x24b7ceff,13));
        body.addView(name,FILL,dp(48));
        body.addView(timeText(tr("Only HTTPS tabs without queries or fragments. Skipped","Только HTTPS без параметров и фрагментов. Пропущено")+" · "+current.skipped,13,0xffbcc2cf),FILL,WRAP);
        body.addView(timeText(tr("SAVED","СНИМКИ")+"   ·   "+list.length()+" / 12",12,MINT),FILL,WRAP);
        LinearLayout historyRows=row(true);historyRows.setGravity(Gravity.START);
        ScrollView scroll=new ScrollView(this);scroll.addView(historyRows);
        body.addView(scroll,FILL,Math.min(dp(265),Math.max(dp(72),dp(74)*list.length())));
        AlertDialog dialog=showMenu(new AlertDialog.Builder(this).setTitle(tr("Time Machine","Машина времени")).setView(body)
            .setPositiveButton(tr("Save","Сохранить"),null)
            .setNeutralButton(tr("Import JSON","Импорт JSON"),(d,n)->pickProject(null))
            .setNegativeButton(tr("Close","Закрыть"),null));
        if(list.length()==0)historyRows.addView(timeText(tr("Save a snapshot to restore selected tabs later.","Сохраните снимок, чтобы вернуть нужные вкладки позже."),14,WHITE),FILL,WRAP);
        for(int i=0;i<list.length();i++){
            final int index=i;
            JSONObject item=list.optJSONObject(i);if(item==null)continue;
            String title=item.optString("title");
            TextView line=timeText(title+"\n"+java.text.DateFormat.getDateTimeInstance(java.text.DateFormat.SHORT,java.text.DateFormat.SHORT)
                .format(new java.util.Date(item.optLong("at")))+"   ·   "+tr("Tabs","Вкладки")+"   "+item.optInt("count"),14,WHITE);
            line.setBackground(pill(0x1dabc2ef,13));line.setPadding(dp(14),dp(9),dp(12),dp(9));
            line.setContentDescription(title);line.setFocusable(true);
            line.setOnClickListener(v->{dialog.dismiss();reviewProject(item.optString("data"),title,index,false);});
            LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(FILL,WRAP);
            lp.setMargins(0,0,0,dp(7));historyRows.addView(line,lp);
        }
        Button save=dialog.getButton(AlertDialog.BUTTON_POSITIVE);save.setEnabled(!current.pages.isEmpty());
        save.setOnClickListener(v->{
            if(active.secret)return;
            String title=name.getText().toString().trim();
            if(title.isEmpty())title=tr("Tabs","Вкладки")+" · "+Uri.parse(current.pages.get(0).url).getHost();
            try{
                JSONArray next=new JSONArray().put(new JSONObject().put("title",title).put("at",System.currentTimeMillis())
                    .put("count",current.pages.size()).put("data",current.encode(null,false)));
                for(int i=0;i<Math.min(11,list.length());i++)next.put(list.get(i));
                prefs.edit().putString(Workspace33.KEY,next.toString()).apply();
                dialog.dismiss();timeMachine();
            }catch(JSONException invalid){projectError();}
        });
    }
    private void projectError(){flash(tr("Invalid or oversized project","Ошибка формата или размера проекта"));}
    private int[] compareProject(Workspace33 project){
        ArrayList<String> links=new ArrayList<>();
        for(Tab t:tabs)links.add(t.secret?"":t.url);
        return project.matches(links);
    }
    private void restoreProject(Workspace33 project,boolean[] checked){
        if(active.secret)return;
        int[] match=compareProject(project);
        Tab first=null,added=null;
        ArrayList<Tab> incoming=new ArrayList<>();
        for(int i=0;i<checked.length;i++)if(checked[i]){
            if(match[i]>=0){if(first==null)first=tabs.get(match[i]);continue;}
            Workspace33.Entry entry=project.pages.get(i);
            Tab t=new Tab();t.url=entry.url;t.group=entry.folder;t.pinned=entry.pin;
            incoming.add(t);if(added==null)added=t;
        }
        int index=0;while(index<tabs.size()&&tabs.get(index).pinned)index++;
        for(Tab t:incoming)if(t.pinned)tabs.add(index++,t);else tabs.add(t);
        if(added!=null||first!=null)switchTo(added!=null?added:first);
    }
    private void reviewProject(String raw,String title,int index,boolean sending){
        if(active.secret)return;
        final Workspace33 project;
        try{project=Workspace33.decode(raw);}catch(Exception bad){projectError();return;}
        String client=connect.client;
        int[] match=compareProject(project);int missing=0;for(int n:match)if(n<0)missing++;
        boolean[] checked=new boolean[match.length];
        LinearLayout body=row(true);body.setPadding(dp(12),dp(4),dp(12),dp(4));
        body.addView(timeText(sending?tr("Review URLs and groups before sending","Проверьте адреса и папки перед отправкой"):
            tr("Already open","Уже открыто")+" · "+(match.length-missing)+"     "+tr("Missing","Отсутствует")+" · "+missing,14,MINT),FILL,WRAP);
        LinearLayout actions=row(false);
        TextView all=timeText(tr("Select all","Выбрать все"),13,WHITE),only=timeText(tr("Only missing","Недостающие"),13,WHITE);
        for(TextView t:new TextView[]{all,only}){t.setGravity(Gravity.CENTER);t.setBackground(pill(0x22b3cbff,16));actions.addView(t,new LinearLayout.LayoutParams(0,dp(42),1f));}
        if(!sending)body.addView(actions,FILL,WRAP);
        LinearLayout lines=row(true);ScrollView scroll=new ScrollView(this);scroll.addView(lines);
        body.addView(scroll,FILL,Math.min(dp(315),Math.max(dp(94),dp(83)*match.length)));
        CheckBox[] boxes=new CheckBox[match.length];
        for(int i=0;i<match.length;i++){
            Workspace33.Entry page=project.pages.get(i);
            CheckBox box=boxes[i]=new CheckBox(this);
            String detail=(page.pin?"◆  ":"")+page.folder;
            String state=sending?"":match[i]<0?tr("+ Add","+ Добавить"):tr("✓ Open","✓ Открыта");
            box.setText(page.url+"\n"+detail+(detail.isEmpty()?"":"   ")+state);
            box.setContentDescription(page.url);box.setTextSize(14);box.setTextColor(WHITE);
            box.setTextDirection(View.TEXT_DIRECTION_LTR);box.setGravity(Gravity.CENTER_VERTICAL|Gravity.START);
            box.setMinHeight(dp(68));box.setPadding(dp(9),dp(7),dp(8),dp(7));
            box.setButtonTintList(android.content.res.ColorStateList.valueOf(MINT));
            box.setBackground(pill(match[i]<0?0x277f9cff:0x148398be,14));
            box.setChecked(checked[i]=sending||missing==0||match[i]<0);
            LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(FILL,WRAP);
            lp.setMargins(0,dp(6),0,0);lines.addView(box,lp);
        }
        AlertDialog.Builder builder=new AlertDialog.Builder(this).setTitle(title).setView(body)
            .setPositiveButton(sending?tr("Send","Отправить"):tr("Restore","Вернуть"),null)
            .setNegativeButton(tr("Back","Назад"),(d,n)->{if(!sending)timeMachine();});
        if(!sending)builder.setNeutralButton(tr("More","Ещё"),(d,n)->{
            ArrayList<String> options=new ArrayList<>();
            options.add(tr("Export selection · JSON","Экспорт выбранного · JSON"));
            if(index>=0)options.add(tr("Delete snapshot","Удалить снимок"));
            showMenu(new AlertDialog.Builder(this).setTitle(title).setItems(options.toArray(new String[0]),(menu,k)->{
                if(active.secret)return;
                if(k==0){
                    try{pickProject(project.encode(checked,false));}catch(JSONException invalid){projectError();}
                }else showMenu(new AlertDialog.Builder(this).setTitle(tr("Delete snapshot?","Удалить снимок?")).setMessage(title)
                    .setPositiveButton(tr("Delete","Удалить"),(confirm,i)->{
                        JSONArray list=timeArchive();
                        if(!active.secret&&list.optJSONObject(index)!=null&&raw.equals(list.optJSONObject(index).optString("data"))){
                            list.remove(index);prefs.edit().putString(Workspace33.KEY,list.toString()).apply();
                        }
                        timeMachine();
                    }).setNegativeButton(android.R.string.cancel,null));
            }));
        });
        AlertDialog dialog=showMenu(builder);
        Button restore=dialog.getButton(AlertDialog.BUTTON_POSITIVE);
        Runnable count=()->{
            int n=0;for(boolean value:checked)if(value)n++;
            restore.setText((sending?tr("Send","Отправить"):tr("Restore","Вернуть"))+" · "+n);
            restore.setEnabled(n>0);
            all.setText(n==checked.length?tr("Deselect","Снять выбор"):tr("Select all","Выбрать все"));
        };
        for(int i=0;i<boxes.length;i++){
            final int pos=i;boxes[i].setOnCheckedChangeListener((b,on)->{checked[pos]=on;count.run();});
        }
        count.run();
        all.setOnClickListener(v->{
            boolean any=false;for(boolean b:checked)if(!b)any=true;
            for(CheckBox box:boxes)box.setChecked(any);
        });
        only.setOnClickListener(v->{for(int i=0;i<boxes.length;i++)boxes[i].setChecked(match[i]<0);});
        restore.setOnClickListener(v->{
            if(active.secret)return;
            if(sending){
                if(!client.equals(connect.client)||!connect.paired())return;
                try{connect.send("text","VANTA Link 5",project.encode(checked,true));}
                catch(JSONException invalid){projectError();return;}
            }else restoreProject(project,checked);
            dialog.dismiss();
        });
    }
    private void pickProject(String json){
        if(active.secret)return;
        boolean writing=json!=null;
        Intent intent=new Intent(writing?Intent.ACTION_CREATE_DOCUMENT:Intent.ACTION_OPEN_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE).setType("application/json");
        if(writing)intent.putExtra(Intent.EXTRA_TITLE,"VANTA-project.json");
        pendingProject=writing?json.getBytes(java.nio.charset.StandardCharsets.UTF_8):null;
        try{startActivityForResult(intent,writing?SAVE_PROJECT:OPEN_PROJECT);}
        catch(ActivityNotFoundException ex){pendingProject=null;flash(tr("No file picker","Нет выбора файлов"));}
    }
    private void projectFile(int request,Uri uri){
        byte[] bytes=pendingProject;pendingProject=null;
        if(active.secret||uri==null||!"content".equals(uri.getScheme()))return;
        new Thread(()->{
            try{
                if(request==SAVE_PROJECT){
                    if(bytes==null)throw new java.io.IOException();
                    try(java.io.OutputStream out=getContentResolver().openOutputStream(uri,"wt")){out.write(bytes);}
                    runOnUiThread(()->{if(!isDestroyed()&&!active.secret)flash(tr("Project saved","Проект сохранён"));});
                }else{
                    final String raw;
                    try(java.io.InputStream in=getContentResolver().openInputStream(uri)){raw=Workspace33.read(in);}
                    runOnUiThread(()->{if(!isDestroyed()&&!isFinishing()&&!active.secret)reviewProject(raw,tr("Incoming project","Входящий проект"),-1,false);});
                }
            }catch(Exception invalid){runOnUiThread(()->{if(!isDestroyed()&&!active.secret)projectError();});}
        },"vanta-project").start();
    }
    private int grant35(Actions35.Tool tool){
        int value=prefs.getInt(Actions35.key(tool),0);
        return (value==Actions35.API||value==-Actions35.API)?value:0;
    }
    private void updateGrant35(Actions35.Tool tool,int value){
        if(active.secret)return;
        SharedPreferences.Editor edit=prefs.edit();
        if(value==0)edit.remove(Actions35.key(tool));else edit.putInt(Actions35.key(tool),value);
        edit.apply();tools35(null);
    }
    private String toolName35(Actions35.Tool t){
        if(t==Actions35.Tool.CLEAN)return tr("Clean link","Чистая ссылка");
        if(t==Actions35.Tool.CITATION)return tr("Markdown link","Ссылка Markdown");
        return tr("Inspect URL","Разбор адреса");
    }
    private void tools35(Actions35.Tool selected){
        if(active.secret)return;
        Tab tab=active;
        String raw=tab.url;
        LinearLayout body=row(true);
        body.setPadding(dp(16),dp(4),dp(16),dp(4));
        body.setGravity(Gravity.START);
        ScrollView scroll=new ScrollView(this);scroll.addView(body);
        body.addView(timeText("VANTA API 1    /    "+tr("ON DEMAND","ПО НАЖАТИЮ"),12,MINT),FILL,WRAP);
        final AlertDialog dialog=showMenu(new AlertDialog.Builder(this).setTitle(tr("Extension Center","Центр расширений"))
            .setView(scroll).setNegativeButton(tr("Done","Готово"),null));
        for(Actions35.Tool t:Actions35.Tool.values()){
            boolean chosen=selected==t;
            int value=grant35(t);boolean enabled=value==Actions35.API;
            LinearLayout card=row(true);
            card.setPadding(dp(6),dp(6),dp(6),dp(8));
            card.setBackground(pill(chosen?0x305a92c9:0x44060913,17));
            TextView label=timeText(toolName35(t),17,WHITE);
            card.addView(label,FILL,WRAP);
            card.addView(timeText(t==Actions35.Tool.CLEAN?tr("Remove UTM and ad tracking parameters.","Убирает UTM и рекламные метки."):
                t==Actions35.Tool.CITATION?tr("Format a link for notes.","Ссылка с заголовком для заметок."):
                tr("Domain, path and parameter names.","Домен, путь и имена параметров."),14,0xffc7cfdf),FILL,WRAP);
            if(!chosen){
                TextView action=chip34(enabled?tr("Open","Открыть"):value==0?tr("Review access","Проверить доступ"):tr("Disabled","Выключено"),
                    enabled,()->{dialog.dismiss();tools35(t);});
                action.setContentDescription(toolName35(t));card.addView(action,FILL,dp(44));
            }else{
                String access=t==Actions35.Tool.CITATION?tr("Tab URL and title","Адрес и заголовок вкладки"):tr("Tab URL","Адрес вкладки");
                if(t!=Actions35.Tool.INSPECT)access+=tr(" · Clipboard write on request"," · Запись в буфер по нажатию");
                card.addView(timeText(access,13,MINT),FILL,WRAP);
                if(enabled){
                    String result=Actions35.run(t,value,raw,tab.title);
                    TextView out=timeText(result.isEmpty()?tr("Open a page first","Сначала откройте страницу"):result,14,WHITE);
                    out.setTextIsSelectable(!result.isEmpty());card.addView(out,FILL,WRAP);
                    if(!result.isEmpty()&&t!=Actions35.Tool.INSPECT){
                        card.addView(chip34(tr("Copy","Копировать"),true,()->{
                            if(active!=tab||active.secret||!raw.equals(active.url)||grant35(t)!=Actions35.API)return;
                            getSystemService(android.content.ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("VANTA",result));
                            flash(tr("Copied","Скопировано"));
                        }),FILL,dp(44));
                        card.addView(new Space(this),FILL,dp(6));
                    }
                }
                if(value==0)card.addView(chip34(tr("Allow and install","Разрешить и установить"),true,()->{
                    dialog.dismiss();updateGrant35(t,Actions35.API);
                }),FILL,dp(44));
                else{
                    LinearLayout actions=row(false);
                    actions.addView(chip34(enabled?tr("Disable","Отключить"):tr("Enable","Включить"),false,()->{
                        dialog.dismiss();updateGrant35(t,-value);
                    }),flex());
                    actions.addView(new Space(this),dp(6),1);
                    actions.addView(chip34(tr("Remove","Удалить"),false,()->{dialog.dismiss();updateGrant35(t,0);}),flex());
                    card.addView(actions,FILL,dp(44));
                }
            }
            body.addView(card,FILL,WRAP);body.addView(new Space(this),FILL,dp(8));
        }
    }
    private void apps35(){
        if(active.secret)return;
        ArrayList<String> pins=Actions35.pins(prefs.getString(Actions35.PINS,""));
        LinearLayout body=row(true);
        body.setPadding(dp(16),dp(6),dp(16),dp(4));body.setGravity(Gravity.START);
        ScrollView scroll=new ScrollView(this);scroll.addView(body);
        AlertDialog dialog=showMenu(new AlertDialog.Builder(this).setTitle(tr("Mini Apps","Мини-приложения"))
            .setView(scroll).setNegativeButton(tr("Done","Готово"),null));
        body.addView(timeText(tr("Only the HTTPS homepage is saved. Tap to open in a mini window.",
            "Сохраняется только главная страница HTTPS-сайта. Нажмите для открытия в мини-окне."),14,0xffd0dbed),FILL,WRAP);
        EditText url=new EditText(this);
        url.setTextColor(WHITE);url.setHintTextColor(0xffbec6d8);url.setHint("https://example.org");
        url.setContentDescription(tr("App address","Адрес приложения"));
        url.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_URI);
        url.setSingleLine();url.setTextSize(15);url.setText(Actions35.origin(active.url));
        body.addView(url,FILL,dp(48));
        Runnable store=()->prefs.edit().putString(Actions35.PINS,String.join("\n",pins)).apply();
        TextView pin=chip34(tr("Pin","Закрепить"),true,()->{
            if(active.secret)return;
            String site=Actions35.origin(url.getText().toString().trim());
            if(site.isEmpty()||!allowed(site)){url.setError(tr("Check HTTPS URL","Проверьте HTTPS-адрес"));return;}
            if(pins.contains(site)){url.setError(tr("Already pinned","Уже закреплено"));return;}
            if(pins.size()>=8)return;
            pins.add(site);store.run();dialog.dismiss();apps35();
        });
        pin.setEnabled(pins.size()<8);if(!pin.isEnabled())pin.setAlpha(.5f);
        body.addView(pin,FILL,dp(44));body.addView(new Space(this),FILL,dp(10));
        body.addView(timeText(tr("PINNED","ЗАКРЕПЛЁННЫЕ")+"    ·    "+pins.size()+" / 8",12,MINT),FILL,WRAP);
        for(String site:pins){
            LinearLayout item=row(false);
            item.addView(chip34(Uri.parse(site).getHost(),false,()->{
                if(active.secret||!allowed(site))return;
                pins.remove(site);pins.add(0,site);store.run();dialog.dismiss();preview(site,true);
            }),flex());
            item.addView(new Space(this),dp(6),1);
            TextView remove=chip34("×",false,()->{
                if(active.secret)return;
                pins.remove(site);store.run();dialog.dismiss();apps35();
            });
            remove.setTextSize(21);remove.setContentDescription(tr("Unpin ","Открепить ")+site);
            item.addView(remove,dp(46),FILL);body.addView(item,FILL,dp(48));body.addView(new Space(this),FILL,dp(7));
        }
    }
    private void translate35(Tab tab){
        if(active!=tab||tab.secret||!allowed(tab.url))return;
        String url=tab.url;
        showMenu(new AlertDialog.Builder(this).setMessage(tr("Share this URL with Google Translate?","Передать адрес страницы в Google Переводчик?"))
            .setNegativeButton(android.R.string.cancel,null).setPositiveButton(android.R.string.ok,(dlg,n)->{
                if(active!=tab||active.secret||!url.equals(tab.url))return;
                open();visit("https://translate.google.com/translate?sl=auto&tl="+(ru?"ru":"en")+"&u="+Uri.encode(url));
            }));
    }
    private void vantaActions(){
        compact(false);
        ArrayList<String> labels=new ArrayList<>();
        ArrayList<Runnable> jobs=new ArrayList<>();
        java.util.function.BiConsumer<String,Runnable> add=(title,run)->{labels.add(title);jobs.add(run);};
        Tab page=active;
        if(!page.secret&&!page.loading&&!page.failed&&Actions35.web(page.url)!=null){
            if(Actions35.foreign(page.language35,ru))add.accept(tr("Translate page","Перевести страницу"),()->translate35(page));
            if(page.media35&&page.page!=null)add.accept(tr("Pause / play","Пауза / воспроизведение"),()->{
                if(active!=page||active.secret||page.page==null)return;
                page.page.evaluateJavascript("(()=>{const e=document.querySelector('audio,video');if(e)e.paused?e.play():e.pause()})()",null);
                restartIsland();
            });
            Actions35.Tool clean=Actions35.Tool.CLEAN;
            if(grant35(clean)==Actions35.API&&!page.url.equals(Actions35.run(clean,grant35(clean),page.url,"")))
                add.accept(toolName35(clean),()->tools35(clean));
        }
        add.accept(tr("New tab","Новая вкладка"),this::open);
        add.accept(tr("Tabs","Вкладки")+"   ·   "+visibleTabs().size(),this::overview);
        add.accept(tr("Home","Главная"),this::home);
        add.accept("HyperGlass",this::materials);
        if(!active.secret){
            add.accept(tr("Extension Center","Центр расширений"),()->tools35(null));
            add.accept(tr("Mini Apps","Мини-приложения"),this::apps35);
            add.accept("VANTA Flow",this::flowMenu36);
            add.accept("VANTA Motion",this::motionMenu37);
            add.accept(tr("Focus","Фокус"),this::focusMenu36);
            add.accept(tr("Polar lights","Полярное сияние"),this::auroraMenu36);
            add.accept("Smart Sleep  ·  Eco",this::powerPanel35);
            add.accept(tr("Tab map","Карта вкладок"),this::tabMap);
            add.accept(tr("Time Machine","Машина времени"),this::timeMachine);
            add.accept(tr("Downloads","Загрузки"),this::downloads);
            add.accept("VANTA Link",()->connect.show());
        }
        add.accept(tr("Settings and tools","Настройки и инструменты"),this::advanced);
        add.accept(tr("More actions","Все действия"),this::menu);
        showMenu(new AlertDialog.Builder(this).setTitle("VANTA 3.1  ·  Light")
            .setItems(labels.toArray(new String[0]),(d,n)->jobs.get(n).run()));
    }
    private void tabMap(){
        if(active.secret)return;
        java.util.LinkedHashMap<String,ArrayList<Tab>> map=new java.util.LinkedHashMap<>();
        for(Tab tab:visibleTabs()){
            String host=Uri.parse(tab.url).getHost();
            String key=!tab.group.isEmpty()?tab.group:(host!=null?host:tr("Home","Главная"));
            map.computeIfAbsent(key,k->new ArrayList<>()).add(tab);
        }
        String[] names=map.keySet().toArray(new String[0]);
        String[] labels=new String[names.length];
        for(int i=0;i<names.length;i++)labels[i]=names[i]+"   ·   "+map.get(names[i]).size();
        showMenu(new AlertDialog.Builder(this).setTitle(tr("Tab map","Карта вкладок"))
            .setItems(labels,(d,n)->{
                if(active.secret)return;
                ArrayList<Tab> pages=map.get(names[n]);
                String[] titles=new String[pages.size()];
                for(int i=0;i<titles.length;i++)titles[i]=(active==pages.get(i)?"●  ":"")+tabTitle(pages.get(i));
                showMenu(new AlertDialog.Builder(this).setTitle(names[n]).setItems(titles,(dialog,i)->{
                    Tab selected=pages.get(i);
                    if(!active.secret&&tabs.contains(selected))switchTo(selected);
                }).setNegativeButton(tr("Back","Назад"),(dialog,i)->tabMap()));
            }));
    }
    private void menu(){
        String[] common={active.secret?tr("Normal tabs","Обычные вкладки"):tr("Private tabs","Приватные вкладки"),
                tr("Tab groups","Группы вкладок"),tr("Wallpaper","Обои"),tr("Search","Поиск")+" · "+engines[prefs.getInt("engine",0)],
                tr("Ad and tracker filter","Фильтр рекламы и трекеров")+"  "+(shield?"✓":"–")};
        ArrayList<String> entries=new ArrayList<>(java.util.Arrays.asList(common));
        if(!active.secret)java.util.Collections.addAll(entries,"VANTA Link",tr("History","История"),tr("Downloads","Загрузки"),tr("Translate page","Перевести страницу"));
        int more=entries.size();
        entries.add(tr("Settings and tools","Настройки и инструменты"));
        entries.add(tr("Reader","Чтение"));
        if(!active.secret)entries.add(tr("Offline reading","Без интернета"));
        LinearLayout title=row(false);
        title.setPadding(dp(18),dp(10),dp(14),dp(6));
        TextView heading=text(active.secret?"VANTA":"VANTA Trails   ›",14,WHITE);
        heading.setSingleLine(true);heading.setEllipsize(TextUtils.TruncateAt.END);
        heading.setLetterSpacing(.04f);
        heading.setGravity(Gravity.START|Gravity.CENTER_VERTICAL);
        heading.setTypeface(Typeface.DEFAULT_BOLD);
        title.addView(heading,new LinearLayout.LayoutParams(0,dp(48),1));
        TextView updates=text(hasUpdate()?tr("↑ Update","↑ Обновить"):tr("Updates","Обновления"),14,MINT);
        updates.setContentDescription(tr("Updates","Обновления"));
        updates.setPadding(dp(14),0,dp(14),0);updates.setBackground(lens(26,MINT,218));
        if(!active.secret)title.addView(updates,WRAP,dp(44));
        AlertDialog choices=showMenu(new AlertDialog.Builder(this).setCustomTitle(title).setItems(entries.toArray(new String[0]),(d,i)->{
            if(i==more){advanced();return;}
            if(i==more+1){reader();return;}
            if(i==more+2){offline();return;}
            switch(i){
                case 0:switchMode();break;
                case 1: groups();break;
                case 2: wallpaperGallery(tr("Wallpaper","Обои"));break;
                case 3: choose("engine",tr("Search","Поиск"),engines);break;
                case 4: shield=!shield;prefs.edit().putBoolean("shield",shield).apply();menu();break;
                case 5: connect.show();break;
                case 6:
                    String[] list=history.toArray(new String[0]);
                    AlertDialog.Builder b=new AlertDialog.Builder(this).setTitle(entries.get(i));
                    if(list.length==0)b.setMessage(tr("No history yet","История пуста"));
                    else b.setItems(list,(dlg,n)->visit(list[n]));
                    b.setNeutralButton(tr("Clear","Очистить"),(dlg,n)->{history.clear();prefs.edit().remove("history").remove(Workspace33.KEY).apply();}).show();
                    break;
                case 7:
                    downloads();
                    break;
                case 8:
                    if(!allowed(active.url)){flash(tr("Open a page first","Сначала откройте страницу"));break;}
                    String url=active.url;
                    new AlertDialog.Builder(this).setMessage(tr("Share this URL with Google Translate?","Передать адрес страницы в Google Переводчик?"))
                        .setNegativeButton(android.R.string.cancel,null).setPositiveButton(android.R.string.ok,(dlg,n)->{
                            open();visit("https://translate.google.com/translate?sl=auto&tl="+(ru?"ru":"en")+"&u="+Uri.encode(url));
                        }).show();break;
            }
        }));
        if(!active.secret){
            heading.setContentDescription("VANTA Trails");
            heading.setBackground(softPress());
            heading.setOnClickListener(v->{choices.dismiss();trails();});
        }
        updates.setOnClickListener(v->{choices.dismiss();updatePreferences();});
        if(!wide)choices.getWindow().setGravity(Gravity.BOTTOM);
    }
    private void choose(String key,String title,String[] options){
        new AlertDialog.Builder(this).setTitle(title).setSingleChoiceItems(options,prefs.getInt(key,0),(d,i)->{
            prefs.edit().putInt(key,i).apply();d.dismiss();display();
        }).show();
    }
    private void groups(){
        EditText name=new EditText(this);name.setSingleLine();name.setHint(tr("Group name","Имя группы"));name.setText(active.group);
        ArrayList<Tab> visible=new ArrayList<>();
        for(Tab t:tabs)if(t.secret==active.secret)visible.add(t);
        visible.sort((a,b)->a.group.compareToIgnoreCase(b.group));
        String[] list=new String[visible.size()];
        for(int i=0;i<list.length;i++)list[i]=caption(visible.get(i));
        showMenu(new AlertDialog.Builder(this).setTitle(tr("Tab groups","Группы вкладок")).setView(name).setItems(list,(d,i)->switchTo(visible.get(i)))
            .setPositiveButton(tr("Apply","Применить"),(d,i)->{
                String s=name.getText().toString().trim();active.group=s.substring(0,Math.min(36,s.length()));save();tabsView();
            }));
    }
    private void systemDownloads(){
        try{startActivity(new Intent(DownloadManager.ACTION_VIEW_DOWNLOADS));}
        catch(ActivityNotFoundException e){flash(tr("Open Downloads in Files","Откройте загрузки в Файлах"));}
    }
    private void fileAction(DownloadManager dm,long id,boolean share){
        if(active.secret)return;
        java.util.concurrent.CompletableFuture.supplyAsync(()->{
            try{
                Uri uri=dm.getUriForDownloadedFile(id);
                if(uri==null || !"content".equals(uri.getScheme()))return null;
                String type=dm.getMimeTypeForDownloadedFile(id);
                if(type==null || type.isEmpty())type="application/octet-stream";
                Intent intent=new Intent(share?Intent.ACTION_SEND:Intent.ACTION_VIEW);
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                if(share){
                    intent.setType(type).putExtra(Intent.EXTRA_STREAM,uri);
                    intent.setClipData(ClipData.newRawUri("VANTA",uri));
                }else intent.setDataAndType(uri,type);
                return intent;
            }catch(RuntimeException unavailable){return null;}
        }).thenAccept(intent->timer.post(()->{
            if(isDestroyed() || isFinishing() || isStopped || active.secret)return;
            if(intent!=null)try{
                startActivity(Intent.createChooser(intent,share?tr("Share","Поделиться"):tr("Open","Открыть")));return;
            }catch(RuntimeException unavailable){}
            flash(tr("File unavailable","Файл недоступен"));
        }));
    }
    private String fileSize(long bytes){
        return android.text.format.Formatter.formatShortFileSize(this,bytes);
    }
    private void cancelDownload(DownloadManager dm,long id){
        showMenu(new AlertDialog.Builder(this).setTitle(tr("Cancel download?","Отменить загрузку?"))
            .setNegativeButton(android.R.string.cancel,null).setPositiveButton(android.R.string.ok,(d,n)->
                java.util.concurrent.CompletableFuture.runAsync(()->{
                    try(android.database.Cursor c=dm.query(new DownloadManager.Query().setFilterById(id))){
                        if(c!=null && c.moveToFirst() && c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS))<DownloadManager.STATUS_SUCCESSFUL)dm.remove(id);
                    }catch(RuntimeException ignored){}
                })));
    }
    private static final class Download {
        final long id,total,read;
        final int state;
        final String title;
        Download(android.database.Cursor c){
            id=c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_ID));
            total=c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
            read=Math.max(0,c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR)));
            state=c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
            title=c.getString(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TITLE));
        }
        boolean active(){return state<DownloadManager.STATUS_SUCCESSFUL;}
        int percent(){return total>0?(int)Math.min(100,100d*read/total):0;}
    }
    private static final int INSPECT38=346;
    private void pick38(){
        if(active.secret)return;
        try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .putExtra(Intent.EXTRA_LOCAL_ONLY,true).setType("*/*"),INSPECT38);}
        catch(Exception unavailable){flash(tr("No file picker","Нет доступа к файлам"));}
    }
    static String platform38(String name){
        if(name==null || name.matches("(?s).*[\\x00-\\x1f\\u202a-\\u202e\\u2066-\\u2069].*"))return "";
        int p=name.lastIndexOf('.');
        if(p<1)return "";
        return switch(name.substring(p+1).toLowerCase(java.util.Locale.ROOT)){
            case "exe","msi","msix","msixbundle","appx","appxbundle" -> "Windows";
            case "apk" -> "Android";case "ipa" -> "iOS";default -> "";
        };
    }
    static final class Report38 {
        final String name,hash;
        final long size;
        Report38(String title,java.io.InputStream input,java.util.concurrent.atomic.AtomicBoolean stop) throws Exception {
            name=title;
            java.security.MessageDigest md=java.security.MessageDigest.getInstance("SHA-256");
            byte[] buf=new byte[128*1024];long bytes=0;
            while(true){
                if(stop.get())throw new java.io.InterruptedIOException();
                int n=input.read(buf);if(n<0)break;
                bytes+=n;md.update(buf,0,n);
            }
            size=bytes;StringBuilder hex=new StringBuilder(64);
            for(byte b:md.digest())hex.append(Integer.toHexString((b&255)|256).substring(1));
            hash=hex.toString();
        }
    }
    private void inspect38(Uri file){
        if(active.secret||file==null||!"content".equals(file.getScheme()))return;
        var stop=new java.util.concurrent.atomic.AtomicBoolean();
        AlertDialog loading=showMenu(new AlertDialog.Builder(this).setTitle("SHA-256")
            .setMessage(tr("Reading file…","Чтение файла…")).setNegativeButton(android.R.string.cancel,null));
        loading.setOnDismissListener(d->stop.set(true));
        new Thread(()->{
            try(java.io.InputStream in=getContentResolver().openInputStream(file)){
                String name=tr("File","Файл");
                String col=android.provider.OpenableColumns.DISPLAY_NAME;
                try(android.database.Cursor c=getContentResolver().query(file,new String[]{col},null,null,null)){
                    if(c!=null&&c.moveToFirst()&&!c.isNull(0))name=c.getString(0);
                }catch(RuntimeException ignored){}
                Report38 report=new Report38(name,in,stop);
                runOnUiThread(()->{
                    if(isDestroyed()||isFinishing()||!loading.isShowing())return;
                    loading.dismiss();if(!active.secret)show38(report);
                });
            }catch(Exception e){runOnUiThread(()->{
                if(!isDestroyed()&&!isFinishing()&&loading.isShowing()){
                    loading.dismiss();if(!active.secret)flash(tr("Cannot read file","Ошибка чтения файла"));
                }
            });}
        },"VANTA SHA-256").start();
    }
    void show38(Report38 report){
        if(active.secret)return;
        LinearLayout body=row(true);body.setGravity(Gravity.START);
        body.setPadding(dp(18),dp(8),dp(18),dp(8));
        ScrollView scroll=new ScrollView(this);scroll.addView(body);
        String target=platform38(report.name);
        body.addView(timeText((target.isEmpty()?"":target+"   ·   ")+fileSize(report.size),13,MINT),FILL,WRAP);
        body.addView(timeText(report.name,18,WHITE),FILL,WRAP);
        body.addView(timeText("SHA-256",13,MINT),FILL,WRAP);
        TextView hash=timeText(report.hash,14,WHITE);hash.setTypeface(android.graphics.Typeface.MONOSPACE);
        hash.setTextIsSelectable(true);hash.setBackground(pill(0x44111c30,12));body.addView(hash,FILL,WRAP);
        EditText expected=new EditText(this);expected.setHint(tr("Publisher’s SHA-256","SHA-256 от издателя"));
        expected.setContentDescription("SHA-256");expected.setTextSize(14);expected.setTypeface(android.graphics.Typeface.MONOSPACE);
        expected.setInputType(android.text.InputType.TYPE_CLASS_TEXT|android.text.InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS|android.text.InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        expected.setMinLines(2);expected.setMaxLines(4);expected.setHorizontallyScrolling(false);
        expected.setTextColor(WHITE);expected.setHintTextColor(0xffbcc2d0);
        body.addView(expected,FILL,WRAP);
        TextView result=timeText("",14,MINT);
        body.addView(chip34(tr("Compare","Сравнить"),true,()->{
            String ref=expected.getText().toString().trim();
            boolean same=report.hash.equalsIgnoreCase(ref);
            result.setTextColor(same?MINT:0xffffb69b);
            result.setText(!ref.matches("[0-9a-fA-F]{64}")?tr("Enter 64 hex digits","Нужны 64 знака 0–9 и A–F"):
                same?tr("Match","Совпадает"):tr("Mismatch","Не совпадает"));
        }),FILL,dp(48));
        expected.addTextChangedListener(new android.text.TextWatcher(){
            public void beforeTextChanged(CharSequence s,int a,int b,int c){}
            public void onTextChanged(CharSequence s,int a,int b,int c){result.setText("");}
            public void afterTextChanged(android.text.Editable e){}
        });
        body.addView(result,FILL,WRAP);
        body.addView(timeText(tr("The file was not run. Publisher signature not checked.","Файл не запускался. Подпись издателя не проверялась."),13,0xffc7cfdf),FILL,WRAP);
        showMenu(new AlertDialog.Builder(this).setTitle(tr("File inspector","Проверка файла"))
            .setView(scroll).setNegativeButton(tr("Close","Закрыть"),null));
    }
    private static final int EXPORT34=345;
    private Transfer34.Job exporting34;
    private void save34(Transfer34.Job job){
        if(active.secret)return;
        exporting34=job;
        try{startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE,job.name()),EXPORT34);}
        catch(Exception unavailable){exporting34=null;flash(tr("No file picker","Нет доступа к файлам"));}
    }
    private void exported34(Uri target){
        Transfer34.Job job=exporting34;exporting34=null;
        if(job==null||target==null||!"content".equals(target.getScheme())||active.secret)return;
        new Thread(()->{
            try(java.io.FileInputStream in=new java.io.FileInputStream(job.output());
                java.io.OutputStream out=getContentResolver().openOutputStream(target,"wt")){
                byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1)out.write(b,0,n);
                out.flush();
            }catch(Exception e){runOnUiThread(()->flash(tr("Export failed","Не удалось сохранить")));return;}
            runOnUiThread(()->flash(tr("Saved","Сохранено")));
        },"Export VANTA").start();
    }
    private TextView chip34(String title,boolean strong,Runnable tap){
        TextView v=text(title,14,strong?INK:WHITE);
        v.setContentDescription(title);v.setBackground(pill(strong?0xffa4efda:0x26c7d4ff,13));
        v.setPadding(dp(6),0,dp(6),0);
        v.setOnClickListener(view->{feedback();tap.run();});
        return v;
    }
    private void direct34(){
        if(active.secret)return;
        final Transfer34 queue=Transfer34.get(getFilesDir());
        final int[] options={4,0};
        String[] speeds={tr("Unlimited","Без лимита"),"256 KiB/s","1 MiB/s","4 MiB/s"};
        int[] values={0,256,1024,4096};
        LinearLayout body=row(true),choices=row(false),actions=row(false),items=row(true);
        body.setPadding(dp(15),dp(6),dp(15),dp(4));body.setGravity(Gravity.START);
        ScrollView scroll=new ScrollView(this);scroll.addView(body);
        EditText link=new EditText(this);
        link.setTextColor(WHITE);link.setHintTextColor(0xffbec6d8);link.setHint("https://example.org/file.zip");
        link.setContentDescription(tr("File URL","Ссылка на файл"));
        link.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_URI);
        link.setSingleLine();link.setTextSize(15);link.setPadding(dp(12),0,dp(12),0);
        link.setBackground(pill(0x39091326,15));link.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
        body.addView(link,FILL,dp(48));
        TextView domain=timeText("",14,MINT);
        body.addView(domain,FILL,WRAP);
        body.addView(timeText(tr("STREAMS    /    SPEED LIMIT","ПОТОКИ    /    ЛИМИТ СКОРОСТИ"),12,MINT),FILL,WRAP);
        final TextView[] tabs34=new TextView[3];
        for(int i=0;i<3;i++){
            int n=1<<i;
            tabs34[i]=chip34(n+"×",false,()->{
                options[0]=n;
                for(int k=0;k<3;k++)tabs34[k].setBackground(pill((1<<k)==n?0x66adbcff:0x22080b14,13));
            });
            if(n==4)tabs34[i].setBackground(pill(0x66adbcff,13));
            choices.addView(tabs34[i],flex());
        }
        TextView speed=chip34(speeds[0],false,()->{});
        speed.setOnClickListener(v->showMenu(new AlertDialog.Builder(this).setTitle(tr("Speed limit","Лимит скорости"))
            .setItems(speeds,(d,i)->{options[1]=values[i];speed.setText(speeds[i]);})));
        choices.addView(speed,dp(129),FILL);body.addView(choices,FILL,dp(46));
        LinearLayout.LayoutParams slot=new LinearLayout.LayoutParams(FILL,dp(46));slot.setMargins(0,dp(8),0,dp(8));
        body.addView(actions,slot);
        LinearLayout bulk=row(false);
        TextView pause=chip34(tr("Pause all","Пауза для всех"),false,()->{}),resume=chip34(tr("Resume all","Продолжить все"),false,()->{});
        bulk.addView(pause,flex());bulk.addView(resume,flex());
        body.addView(bulk,FILL,dp(46));body.addView(items,FILL,WRAP);
        body.addView(timeText(tr("Direct HTTPS links only. Resume reuses complete 4 MiB parts if the server confirms the version. Otherwise the download restarts.",
            "Только прямые HTTPS-ссылки. Если сервер подтвердит версию, готовые части по 4 МиБ сохранятся. Иначе загрузка начнётся заново."),13,0xffc7cfdf),FILL,WRAP);
        AlertDialog dialog=showMenu(new AlertDialog.Builder(this).setTitle(tr("Direct download","Прямая загрузка"))
            .setView(scroll).setNegativeButton(tr("Close","Закрыть"),null));
        body.addView(chip34(tr("Prisma  ·  Send to PC","Prisma  ·  На компьютер"),false,()->{
            String value=link.getText().toString().trim();
            dialog.dismiss();
            if(connect.paired()&&connect.canQueue42)prisma42(value);
            else {flash(tr("Connect to Link on Windows first","Сначала подключитесь к Link на ПК"));connect.show();}
        }),FILL,dp(48));
        class Feed implements Runnable {
            String signature="";
            final java.util.Map<Transfer34.Job,ProgressBar> bars=new java.util.HashMap<>();
            final java.util.Map<Transfer34.Job,TextView> labels=new java.util.HashMap<>();
            void add(boolean later){
                if(active.secret)return;
                try{queue.add(link.getText().toString().trim(),options[0],options[1],later);link.setText("");run();}
                catch(Exception e){flash("duplicate".equals(e.getMessage())?tr("Already queued","Уже в очереди"):
                    "limit".equals(e.getMessage())?tr("16 jobs maximum","До 16 задач"):tr("Check the direct HTTPS link","Проверьте прямую HTTPS-ссылку"));}
            }
            void card(Transfer34.Job j){
                LinearLayout card=row(true),bar=row(false);
                card.setPadding(dp(10),dp(4),dp(10),dp(10));card.setBackground(pill(0x44060913,17));
                card.addView(timeText(j.name(),16,WHITE),FILL,WRAP);
                ProgressBar meter=new ProgressBar(BrowserActivity.this,null,android.R.attr.progressBarStyleHorizontal);
                meter.setMax(1000);meter.setProgressTintList(android.content.res.ColorStateList.valueOf(0xff98e8d4));
                card.addView(meter,FILL,dp(10));bars.put(j,meter);
                TextView label=timeText("",13,MINT);labels.put(j,label);card.addView(label,FILL,WRAP);
                if(j.state.equals("done")){
                    TextView hash=timeText("SHA-256\n"+j.hash,12,WHITE);hash.setTextIsSelectable(true);card.addView(hash,FILL,WRAP);
                    bar.addView(chip34(tr("Save","Сохранить"),true,()->save34(j)),flex());
                }else if(j.active()||j.state.equals("queued")){
                    bar.addView(chip34(tr("Pause","Пауза"),false,()->{queue.command(j,"pause");run();}),flex());
                    if(!j.active())bar.addView(chip34(tr("First","Выше"),false,()->{queue.command(j,"first");run();}),flex());
                }else if(!j.state.equals("changed"))
                    bar.addView(chip34(tr("Resume","Продолжить"),true,()->{queue.command(j,"resume");run();}),flex());
                if(!j.state.equals("done")){
                    int at=0;while(at<3&&values[at]!=j.rate)at++;
                    bar.addView(chip34(speeds[at],false,()->showMenu(new AlertDialog.Builder(BrowserActivity.this)
                        .setTitle(tr("Speed limit","Лимит скорости")).setItems(speeds,(d,i)->{
                            j.rate=values[i];try{j.save();}catch(Exception e){flash(tr("Storage error","Ошибка записи"));}
                            run();
                        }))),flex());
                }
                if(!j.active())bar.addView(button(R.drawable.close,tr("Remove","Убрать"),()->showMenu(new AlertDialog.Builder(BrowserActivity.this)
                    .setTitle(tr("Remove local data?","Удалить данные задачи?")).setMessage(j.name())
                    .setPositiveButton(android.R.string.ok,(d,i)->{queue.command(j,"remove");run();}).setNegativeButton(android.R.string.cancel,null))),dp(44),FILL);
                card.addView(bar,FILL,dp(46));LinearLayout.LayoutParams layout=new LinearLayout.LayoutParams(FILL,WRAP);
                layout.setMargins(0,dp(4),0,dp(4));items.addView(card,layout);
            }
            public void run(){
                timer.removeCallbacks(this);
                if(!dialog.isShowing()||isDestroyed()||active.secret)return;
                ArrayList<Transfer34.Job> list=queue.list();StringBuilder key=new StringBuilder();boolean live=false;
                for(Transfer34.Job j:list){key.append(j.dir.getName()).append(j.state).append(j.rate);live|=j.active()||j.state.equals("queued");}
                if(!signature.equals(key.toString())){
                    signature=key.toString();items.removeAllViews();bars.clear();labels.clear();
                    bulk.setVisibility(list.isEmpty()?View.GONE:View.VISIBLE);
                    boolean canPause=false,canResume=false,stopping=false;
                    for(Transfer34.Job j:list){
                        canPause|=j.state.equals("active")||j.state.equals("queued");
                        canResume|=j.state.equals("paused");stopping|=j.state.equals("stopping");
                    }
                    pause.setEnabled(canPause);resume.setEnabled(canResume&&!stopping);
                    pause.setAlpha(pause.isEnabled()?1f:.45f);resume.setAlpha(resume.isEnabled()?1f:.45f);
                    for(Transfer34.Job j:list)card(j);
                }
                for(Transfer34.Job j:list){
                    String name=switch(j.state){
                        case "active"->tr("Active","Загрузка");case "queued"->tr("Queued","В очереди");
                        case "done"->tr("Saved","Готово");case "paused","stopping"->tr("Paused","Пауза");
                        case "changed"->tr("File changed. Add again","Файл изменился. Добавьте заново");
                        default->tr("Interrupted","Обрыв");
                    };
                    long done=j.done.get(),total=j.total;
                    bars.get(j).setProgress(total>0?(int)(1000L*done/total):0);
                    labels.get(j).setText(name+"  ·  "+(j.workers>0?j.workers:j.lanes)+"×  ·  "+android.text.format.Formatter.formatShortFileSize(BrowserActivity.this,done)+(total>0?" / "+android.text.format.Formatter.formatShortFileSize(BrowserActivity.this,total):""));
                }
                if(live)timer.postDelayed(this,650);
            }
        }
        bulk.setVisibility(View.GONE);
        Feed feed=new Feed();
        pause.setOnClickListener(v->{if(!active.secret){queue.bulk38(true);timer.removeCallbacks(feed);feed.run();}});
        resume.setOnClickListener(v->{if(!active.secret){queue.bulk38(false);timer.removeCallbacks(feed);feed.run();}});
        actions.addView(chip34(tr("Later","Позже"),false,()->feed.add(true)),flex());
        actions.addView(chip34(tr("Download","Скачать"),true,()->feed.add(false)),flex());
        link.addTextChangedListener(new android.text.TextWatcher(){
            public void beforeTextChanged(CharSequence s,int start,int count,int after){}
            public void onTextChanged(CharSequence s,int start,int before,int count){}
            public void afterTextChanged(android.text.Editable s){
                String host="";
                try{host=Transfer34.parse(s.toString().trim()).getHost();}catch(Exception ignored){}
                boolean valid=!host.isEmpty();
                domain.setVisibility(s.length()==0?View.GONE:View.VISIBLE);
                domain.setTextColor(valid?MINT:0xffffb1ac);
                domain.setText(valid?"HTTPS   ·   "+host:tr("Check the direct HTTPS link","Проверьте прямую HTTPS-ссылку"));
                for(int i=0;i<actions.getChildCount();i++){
                    View v=actions.getChildAt(i);v.setEnabled(valid);v.setAlpha(valid?1f:.46f);
                }
            }
        });
        link.setText("");
        dialog.setOnDismissListener(d->timer.removeCallbacks(feed));feed.run();
    }
    Panels39 files39;
    private void folders39(){
        if(active.secret)return;
        files39=new Panels39();files39.open();
    }
    final class Panels39 {
        final Files39.Folder[] dirs=new Files39.Folder[2];
        final LinearLayout body=row(true);
        AlertDialog dialog;
        Files39.Entry chosen;
        int source;
        boolean busy;
        String note="";
        void open(){
            ScrollView scroll=new ScrollView(BrowserActivity.this);
            scroll.addView(body);body.setPadding(dp(14),dp(6),dp(14),dp(6));
            dialog=showMenu(new AlertDialog.Builder(BrowserActivity.this).setTitle("VANTA Files")
                .setView(scroll).setNegativeButton(tr("Close","Закрыть"),null));
            dialog.setOnDismissListener(d->{if(files39==this)files39=null;});
            render();
        }
        boolean available(){return files39==this&&!isFinishing()&&!isDestroyed()&&dialog.isShowing()&&!active.secret;}
        void pick(int side){
            if(!available()||busy)return;
            try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION),Files39.PICK+side);}
            catch(Exception e){flash(tr("No folder picker","Выбор папки недоступен"));}
        }
        void load(int side,Uri tree){
            if(!available()||busy||tree==null)return;
            busy=true;note="";render();
            new Thread(()->{
                try{
                    Files39.Folder f=Files39.load(getContentResolver(),tree);
                    runOnUiThread(()->{if(available()){dirs[side]=f;busy=false;chosen=null;render();}});
                }catch(Exception e){failed(e);}
            },"VANTA Folders").start();
        }
        void failed(Exception e){
            runOnUiThread(()->{
                if(!available())return;
                busy=false;note="collision".equals(e.getMessage())?tr("Name already in use","Имя уже занято"):
                    "limit".equals(e.getMessage())?tr("Folder or archive too large","Слишком большая папка или архив"):
                    tr("Check access, format and available space","Проверьте доступ, формат и свободное место");render();
            });
        }
        void transfer(int side,Files39.Entry f,boolean move){
            if(!available()||busy)return;
            Files39.Folder a=dirs[side],b=dirs[1-side];
            if(b==null||a==null||!a.entries.contains(f))return;
            if(Files39.conflict(b,f)||a.tree.equals(b.tree)){note=tr("Name already in use","Имя уже занято");render();return;}
            showMenu(new AlertDialog.Builder(BrowserActivity.this).setTitle(move?tr("Move file?","Переместить файл?"):tr("Copy file?","Скопировать файл?"))
                .setMessage(a.name+" / "+f.name+"  →  "+b.name+"\n\n"+(move?tr("The file leaves the source folder.","Файл уйдёт из исходной папки."):tr("The original stays in place.","Оригинал останется на месте.")))
                .setNegativeButton(android.R.string.cancel,null)
                .setPositiveButton(tr("Confirm","Подтвердить"),(d,n)->{
                    if(!available()||busy||a!=dirs[side]||b!=dirs[1-side])return;
                    busy=true;note="";render();
                    new Thread(()->{
                        try{
                            Files39.transfer(getContentResolver(),a,f,b,move);
                            Files39.Folder[] fresh=new Files39.Folder[2];
                            for(int k=0;k<2;k++)try{fresh[k]=Files39.load(getContentResolver(),k==side?a.tree:b.tree);}catch(Exception ignored){}
                            runOnUiThread(()->{if(!available())return;
                                dirs[0]=fresh[0];dirs[1]=fresh[1];busy=false;chosen=null;
                                note=(move?tr("Moved","Перемещено"):tr("Copied","Скопировано"))+" · "+f.name;render();
                            });
                        }catch(Exception e){failed(e);}
                    },"VANTA Transfer").start();
                }));
        }
        void list(Files39.Entry entry){
            if(!available()||busy)return;
            busy=true;render();
            new Thread(()->{
                try(java.io.InputStream in=getContentResolver().openInputStream(entry.uri)){
                    var names=Files39.listZip(in,entry.size,getCacheDir());
                    runOnUiThread(()->{if(available()){busy=false;render();archive(entry.name,names);}});
                }catch(Exception e){failed(e);}
            },"VANTA ZIP").start();
        }
        void archive(String title,java.util.List<String> entries){
            LinearLayout sheet=row(true);sheet.setPadding(dp(18),0,dp(18),0);
            EditText input=new EditText(BrowserActivity.this);input.setSingleLine(true);input.setTextSize(15);
            input.setTextColor(WHITE);input.setHintTextColor(0xffcbd3df);input.setHint(tr("Find in archive","Поиск в архиве"));input.setContentDescription(input.getHint());
            sheet.addView(input,FILL,dp(48));
            TextView count=timeText("",13,MINT);sheet.addView(count,FILL,WRAP);
            ListView list=new ListView(BrowserActivity.this);sheet.addView(list,FILL,dp(320));
            Runnable filter=()->{
                String q=input.getText().toString().trim().toLowerCase(Locale.ROOT);
                ArrayList<String> matches=new ArrayList<>();
                for(String path:entries)if(path.toLowerCase(Locale.ROOT).contains(q))matches.add(path);
                count.setText(tr("Listing only","Без распаковки")+"   ·   "+matches.size()+" / "+entries.size());
                list.setAdapter(new ArrayAdapter<String>(BrowserActivity.this,android.R.layout.simple_list_item_1,matches){
                    @Override public View getView(int i,View old,ViewGroup parent){
                        TextView v=timeText(getItem(i),14,WHITE);v.setMinHeight(dp(44));return v;
                    }
                });
            };
            input.addTextChangedListener(new TextWatcher(){
                public void beforeTextChanged(CharSequence s,int a,int b,int c){}
                public void onTextChanged(CharSequence s,int a,int b,int c){filter.run();}
                public void afterTextChanged(Editable s){}
            });filter.run();
            showMenu(new AlertDialog.Builder(BrowserActivity.this).setTitle(title).setView(sheet)
                .setNegativeButton(tr("Close","Закрыть"),null));
        }
        final class Drag {
            final int side;final Files39.Entry item;
            Drag(int s,Files39.Entry f){side=s;item=f;}
        }
        void render(){
            body.removeAllViews();
            body.addView(timeText(tr("Hold a file and drag it to the other folder.","Удерживайте файл и перетащите в другую папку."),13,MINT),FILL,WRAP);
            LinearLayout grid=row(false);grid.setGravity(Gravity.TOP);
            body.addView(grid,FILL,dp(285));
            for(int i=0;i<2;i++){
                final int side=i;Files39.Folder folder=dirs[i];
                LinearLayout col=row(true);col.setGravity(Gravity.TOP);col.setPadding(dp(5),dp(5),dp(5),dp(5));
                int tint=i==0?0x4091baff:0x368fe3cd;
                col.setBackground(pill(tint,15));
                LinearLayout.LayoutParams slot=flex();slot.setMargins(dp(2),0,dp(2),0);grid.addView(col,slot);
                TextView pick=chip34((i==0?"A   ":"B   ")+(folder==null?tr("Folder","Папка"):folder.name),false,()->pick(side));
                pick.setEllipsize(TextUtils.TruncateAt.END);pick.setEnabled(!busy);pick.setTextSize(13);col.addView(pick,FILL,dp(46));
                if(folder==null)continue;
                col.addView(timeText((folder.limited?"2000+":String.valueOf(folder.entries.size()))+tr(" files"," файлов"),12,MINT),FILL,WRAP);
                ListView list=new ListView(BrowserActivity.this);list.setDividerHeight(dp(3));col.addView(list,FILL,FILL);
                list.setAdapter(new ArrayAdapter<Files39.Entry>(BrowserActivity.this,android.R.layout.simple_list_item_1,folder.entries){
                    @Override public View getView(int pos,View recycled,ViewGroup parent){
                        Files39.Entry entry=getItem(pos);
                        TextView v=timeText(entry.name,13,entry.archive()?0xffa4efda:WHITE);
                        v.setMinHeight(dp(46));v.setMaxLines(2);v.setEllipsize(TextUtils.TruncateAt.MIDDLE);
                        v.setBackground(pill(chosen==entry?0x7787aeff:0x44132334,10));v.setContentDescription(entry.name);
                        return v;
                    }
                });
                list.setOnItemClickListener((parent,v,pos,id)->{
                    if(busy)return;
                    chosen=folder.entries.get(pos);source=side;note="";render();
                    if(chosen.archive())list(chosen);
                });
                list.setOnItemLongClickListener((parent,v,pos,id)->!busy&&v.startDragAndDrop(ClipData.newPlainText("VANTA","file"),
                    new View.DragShadowBuilder(v),new Drag(side,folder.entries.get(pos)),0));
                col.setOnDragListener((v,e)->{
                    if(!(e.getLocalState() instanceof Drag drag)||drag.side==side||busy)return false;
                    switch(e.getAction()){
                        case DragEvent.ACTION_DRAG_ENTERED->col.setBackground(pill(0x7794edcf,15));
                        case DragEvent.ACTION_DRAG_EXITED,DragEvent.ACTION_DRAG_ENDED->col.setBackground(pill(tint,15));
                        case DragEvent.ACTION_DROP->transfer(drag.side,drag.item,false);
                    }
                    return true;
                });
            }
            if(chosen!=null&&!busy){
                int side=source;Files39.Entry entry=chosen;
                body.addView(timeText(entry.name+(entry.size>=0?"  ·  "+fileSize(entry.size):""),14,WHITE),FILL,WRAP);
                if(dirs[1-side]!=null){
                    LinearLayout actions=row(false);body.addView(actions,FILL,dp(46));
                    actions.addView(chip34(tr("Copy","Копировать"),true,()->transfer(side,entry,false)),flex());
                    if(entry.movable()&&java.util.Objects.equals(dirs[0].tree.getAuthority(),dirs[1].tree.getAuthority()))
                        actions.addView(chip34(tr("Move","Переместить"),false,()->transfer(side,entry,true)),flex());
                }
            }
            if(busy||!note.isEmpty())body.addView(timeText(busy?tr("Working…","Обработка…"):note,14,MINT),FILL,WRAP);
            body.addView(timeText(tr("ZIP previews up to 128 MiB. Move requires provider support.","Просмотр ZIP до 128 МиБ. Перемещение зависит от хранилища."),12,0xffcbd2e0),FILL,WRAP);
        }
    }
    private void downloads(){
        if(active.secret){flash(tr("Unavailable in private tabs","Недоступно в приватных вкладках"));return;}
        LinearLayout rows=row(true),body=row(true),bar=row(false);
        ScrollView scroll=new ScrollView(this);scroll.addView(rows);
        bar.setPadding(dp(6),dp(4),dp(6),dp(4));bar.setBackground(pill(0x44060913,28));
        TextView all=text(tr("All","Все"),14,WHITE),current=text(tr("Active","Активные"),14,WHITE),
            ready=text(tr("Finished","Готовые"),14,WHITE);
        TextView apps=text(tr("Apps","ПО"),14,WHITE);
        apps.setContentDescription(tr("Installers","Установщики"));
        TextView[] filters={all,current,ready,apps};
        for(TextView view:filters)view.setTextSize(12);
        for(TextView view:filters)bar.addView(view,flex());
        LinearLayout.LayoutParams slot=new LinearLayout.LayoutParams(FILL,dp(54));
        slot.setMargins(dp(15),dp(4),dp(15),dp(6));
        body.addView(bar,slot);
        TextView direct=chip34(tr("Direct download","Прямая загрузка"),false,()->{});
        LinearLayout.LayoutParams directSlot=new LinearLayout.LayoutParams(FILL,dp(46));directSlot.setMargins(dp(15),0,dp(15),dp(6));
        TextView inspect=chip34(tr("Check file  ·  SHA-256","Проверить файл  ·  SHA-256"),true,()->{});
        TextView folders=chip34("VANTA Files",false,()->{});
        body.addView(folders,directSlot);
        body.addView(inspect,directSlot);
        body.addView(direct,directSlot);body.addView(scroll,FILL,WRAP);
        AlertDialog dialog=showMenu(new AlertDialog.Builder(this).setTitle(tr("Downloads","Загрузки")).setView(body)
            .setPositiveButton(tr("All files","Все файлы"),(d,n)->systemDownloads())
            .setNegativeButton(android.R.string.cancel,null));
        DownloadManager dm=getSystemService(DownloadManager.class);
        folders.setOnClickListener(v->{dialog.dismiss();folders39();});
        inspect.setOnClickListener(v->{dialog.dismiss();pick38();});
        direct.setOnClickListener(v->{dialog.dismiss();direct34();});
        // Keep rows and touch targets stable while the Android service reports progress.
        class FileRow {
            final LinearLayout rowView=row(true),line=row(false),file=row(true);
            final TextView heading=text("",14,WHITE),detail=text("",12,0xffbdc4d2),status=text("",13,MINT);
            final ProgressBar meter=new ProgressBar(BrowserActivity.this,null,android.R.attr.progressBarStyleHorizontal);
            final ImageButton cancel;
            Download job;
            long time;
            FileRow(long id){
                line.setPadding(dp(17),0,dp(12),0);
                heading.setGravity(Gravity.START|Gravity.CENTER_VERTICAL);
                heading.setEllipsize(TextUtils.TruncateAt.MIDDLE);
                detail.setGravity(Gravity.START|Gravity.CENTER_VERTICAL);
                file.addView(heading,FILL,dp(25));file.addView(detail,FILL,dp(22));
                line.addView(file,flex());line.addView(status,dp(72),FILL);
                cancel=button(R.drawable.close,tr("Cancel","Отмена"),()->cancelDownload(dm,id));
                line.addView(cancel);line.setBackground(softPress());
                line.setOnClickListener(v->{
                    if(active.secret||job.state!=DownloadManager.STATUS_SUCCESSFUL)return;
                    showMenu(new AlertDialog.Builder(BrowserActivity.this).setTitle(job.title)
                        .setItems(new String[]{tr("Open","Открыть"),tr("Share","Поделиться")},(d,n)->fileAction(dm,id,n==1)));
                });
                rowView.addView(line,FILL,dp(64));rowView.addView(meter,FILL,dp(4));
            }
            void update(Download next,long now){
                if(job!=null && job.state==next.state && job.read==next.read && job.total==next.total &&
                    TextUtils.equals(job.title,next.title) && !next.active())return;
                boolean busy=next.active();
                String sizes=fileSize(next.read);
                if(busy && next.total>0)sizes+=" / "+fileSize(next.total);
                if(busy && job!=null && next.read>job.read && now>time){
                    long speed=(long)(1000d*(next.read-job.read)/(now-time));
                    if(speed>0){
                        sizes+="  ·  "+fileSize(speed)+tr("/s","/с");
                        if(next.total>next.read)sizes+="  ·  "+android.text.format.DateUtils.formatElapsedTime((next.total-next.read)/speed);
                    }
                }
                heading.setText(next.title);detail.setText(sizes);
                status.setText(switch(next.state){
                    case DownloadManager.STATUS_PENDING->tr("Queued","Очередь");
                    case DownloadManager.STATUS_PAUSED->tr("Waiting","Пауза");
                    case DownloadManager.STATUS_RUNNING->next.total>0?next.percent()+"%":"…";
                    case DownloadManager.STATUS_SUCCESSFUL->tr("Open ›","Открыть ›");
                    default->tr("Failed","Ошибка");
                });
                cancel.setVisibility(busy?View.VISIBLE:View.GONE);
                line.setClickable(next.state==DownloadManager.STATUS_SUCCESSFUL);
                meter.setVisibility(busy?View.VISIBLE:View.GONE);
                if(busy){
                    meter.setIndeterminate(next.total<=0);
                    meter.setProgress(next.percent(),job!=null && motionEnabled());
                }
                job=next;time=now;
            }
        }
        class Feed implements Runnable {
            final java.util.LinkedHashMap<Long,FileRow> entries=new java.util.LinkedHashMap<>();
            final TextView empty=text("",15,FAINT);
            int filter;boolean queried,failed;
            void select(int selected){
                if(filters[selected].getBackground()==null || filter!=selected){
                    filter=selected;
                    for(int n=0;n<filters.length;n++){
                        filters[n].setSelected(n==selected);
                        filters[n].setBackground(n==selected?lens(22,MINT,218):softPress());
                    }
                }
                int visible=0;
                for(FileRow entry:entries.values()){
                    boolean show=selected==0 || (selected==3?!platform38(entry.job.title).isEmpty():selected==1?entry.job.active():entry.job.state==DownloadManager.STATUS_SUCCESSFUL);
                    entry.rowView.setVisibility(show?View.VISIBLE:View.GONE);
                    if(show)visible++;
                }
                empty.setText(failed?tr("Downloads unavailable","Загрузки недоступны"):selected==0?
                    tr("No downloads yet","Нет загрузок"):selected==1?tr("No active downloads","Нет активных загрузок"):selected==3?tr("No installers","Нет установщиков"):tr("No finished downloads","Нет готовых загрузок"));
                empty.setVisibility(visible==0 && queried?View.VISIBLE:View.GONE);
            }
            public void run(){
                if(!dialog.isShowing() || isFinishing() || isDestroyed() || active.secret)return;
                if(isStopped || !dialog.getWindow().getDecorView().hasWindowFocus() && queried){timer.postDelayed(this,1500);return;}
                java.util.concurrent.CompletableFuture.supplyAsync(()->{
                    ArrayList<Download> list=new ArrayList<>();
                    try(android.database.Cursor c=dm.query(new DownloadManager.Query())){
                        if(c==null)return null;
                        while(list.size()<40 && c.moveToNext())list.add(new Download(c));
                    }catch(RuntimeException unavailable){return null;}
                    return list;
                }).thenAccept(list->timer.post(()->{
                    if(!dialog.isShowing() || active.secret || isDestroyed())return;
                    long now=SystemClock.elapsedRealtime();
                    queried=true;failed=list==null;
                    if(failed){select(filter);return;}
                    boolean running=false;
                    java.util.HashSet<Long> present=new java.util.HashSet<>();
                    for(Download job:list){
                        running|=job.active();present.add(job.id);
                        FileRow line=entries.get(job.id);
                        if(line==null){
                            line=new FileRow(job.id);entries.put(job.id,line);rows.addView(line.rowView,FILL,WRAP);
                        }
                        line.update(job,now);
                    }
                    entries.entrySet().removeIf(pair->{
                        if(present.contains(pair.getKey()))return false;
                        rows.removeView(pair.getValue().rowView);return true;
                    });
                    select(filter);
                    if(running)timer.postDelayed(this,eco()?2000:1100);
                }));
            }
        }
        Feed feed=new Feed();
        rows.addView(feed.empty,FILL,dp(70));
        for(int i=0;i<filters.length;i++){
            int index=i;
            filters[i].setOnClickListener(v->{feed.select(index);scroll.scrollTo(0,0);feedback();});
        }
        dialog.setOnDismissListener(d->timer.removeCallbacks(feed));
        feed.select(0);feed.run();
    }
    private void download(String url,String agent,String disposition,String mime,long size){
        if(active.secret || !allowed(url))return;
        String filename=URLUtil.guessFileName(url,disposition,mime).replaceAll("[^\\p{L}\\p{N}._ -]","_");
        new AlertDialog.Builder(this).setTitle(tr("Download file?","Скачать файл?")).setMessage(Uri.parse(url).getHost()+"\n"+filename)
            .setNegativeButton(android.R.string.cancel,null).setPositiveButton(android.R.string.ok,(d,i)->{
                try{
                    DownloadManager.Request r=new DownloadManager.Request(Uri.parse(url));
                    r.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,System.currentTimeMillis()+"-"+filename);
                    r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                    lastDownload=getSystemService(DownloadManager.class).enqueue(r);prefs.edit().putLong("activeDownload",lastDownload).apply();restartIsland();
                }catch(Exception e){flash(tr("Download failed","Ошибка загрузки"));}
            }).show();
    }
    private void shortcuts(LinearLayout home){
        String[] defaults={"https://www.google.com","https://www.youtube.com","https://github.com","https://wikipedia.org"};
        int[] colors={0xff3176df,0xffe72740,0xff323440,0xff6354bb};
        String[] symbols={"G","▶","‹ ›","W"};
        String[] labels={"Google","YouTube","GitHub","Wikipedia"};
        LinearLayout glass=row(true);
        glass.setPadding(dp(12),dp(13),dp(12),dp(14));
        glass.setBackground(lens(29,MINT,140));
        TextView heading=text(tr("Favorites","Избранное"),21,WHITE);
        heading.setGravity(Gravity.START|Gravity.CENTER_VERTICAL);heading.setTypeface(Typeface.DEFAULT_BOLD);
        heading.setPadding(dp(5),0,0,dp(6));glass.addView(heading,FILL,dp(44));
        int size=marks.isEmpty()?4:Math.min(12,marks.size()),count=wide&&size>4?6:4;
        for(int start=0;start<size;start+=count){
            LinearLayout links=row(false);
            for(int n=0;n<count;n++){
                int i=start+n;
                LinearLayout col=row(true);
                links.addView(col,flex());
                if(i>=size)continue;
                String url=marks.isEmpty()?defaults[i]:marks.get(i);
                String host=Uri.parse(url).getHost().replaceFirst("^www\\.","");
                TextView letter=text(marks.isEmpty()?symbols[i]:host.substring(0,1).toUpperCase(Locale.ROOT),21,WHITE);
                letter.setTypeface(Typeface.DEFAULT_BOLD);
                GradientDrawable tile=lens(16,colors[i%4],168);
                if(finishIndex()==3&&!prefs.getBoolean("oled",false)){
                    int opacity=255-prefs.getInt("glass",72)*2;
                    tile.setColors(new int[]{(opacity<<24)|0xeffaff,(opacity<<24)|0x142841,
                        (colors[i%4]&0xffffff)|(Math.min(255,opacity+23)<<24)});
                    tile.setStroke(dp(1),0x6adff8ff);
                }
                letter.setBackground(tile);
                col.addView(letter,dp(49),dp(49));
                TextView title=text(marks.isEmpty()?labels[i]:host.split("\\.")[0],12,WHITE);
                title.setSingleLine(true);title.setEllipsize(TextUtils.TruncateAt.END);
                col.addView(title,FILL,dp(30));
                col.setOnClickListener(v->visit(url));
                col.setOnLongClickListener(v->{preview(url);return true;});
            }
            glass.addView(links,FILL,dp(86));
        }
        LinearLayout.LayoutParams dock=new LinearLayout.LayoutParams(wide?dp(550):FILL,WRAP);
        dock.topMargin=dp(14);dock.bottomMargin=dp(14);
        home.addView(glass,dock);
    }
    private static final String[] WALL_NAMES={"Helix","Tidal Glass","Blue Hour","Copper Dunes","Opaline","Echo Chamber","Solaris","Viridian","Prism","Vesper Drive","Cloud Atlas","Silica","Bloom","Cinder","Highline","Frost Moon","Alloy","Orbitals","Lanterns","Cathedral","Aurora Borealis","Singularity","Earth at Night","Rain on Glass","Mercury Pool","Totality","Polar Night","Carina","Rose Titanium","Abyss","Iris","Jade Rings","Ember","Petal","Ion","Prismatic Sand","Afterglow","Inkfall","Chromatic Tide","Eventide","Ice Arches","Dawn Lake","Signal Rain","Rose Quartz","Halo Drift","Eclipse Bay","Ion Veil","Solar Loom","Black Pearl","Lunar Path","Mercury Arc","Pearl Lens","Blue Chrome","Penumbra","Quiet Orbit","Dark Meridian","Amber Fold","Rose Veil","Midnight Satin","Arctic Curtain","Jade Crown","Violet Drift","Ionic","Azure Fold","Celadon","Rosewater","Citrus","Iridescence","Umbra","Kepler","Saturn Blue","Pale Sun","Marsrise","Equinox","Mist Lake","Northern Fjord","Coral Dawn","Silent Peaks","Salt Flats","Last Light","Cobalt","Burnished Gold","Ice Petals","Malachite","Amethyst","Silk Road","Silver Wake","Moon Jelly","Indigo Current","Solar Wind","Sea Glass","After Midnight","Caustic","Petal Glass","Polar Arc","Obsidian Tide","Verdigris","Dune Line","Selene","Twin Suns","Ion Transit","Pearl Drift","Event Silk","Midnight Iris"};
    private static final int[] WALL_ART={R.drawable.scene1,R.drawable.scene2,R.drawable.scene3,R.drawable.scene4,R.drawable.scene5,R.drawable.scene6,R.drawable.scene7,R.drawable.scene8,R.drawable.scene9,R.drawable.scene10,R.drawable.scene11,R.drawable.scene12,R.drawable.scene13,R.drawable.scene14,R.drawable.scene15,R.drawable.scene16,R.drawable.scene17,R.drawable.scene18,R.drawable.scene19,R.drawable.scene20,R.drawable.scene21,R.drawable.scene22,R.drawable.scene23,R.drawable.scene24,R.drawable.scene25,R.drawable.scene26,R.drawable.scene27,R.drawable.scene28,R.drawable.scene29,R.drawable.scene30,R.drawable.scene31,R.drawable.scene32,R.drawable.scene33,R.drawable.scene34,R.drawable.scene35,R.drawable.scene36,R.drawable.scene37,R.drawable.scene38,R.drawable.scene39,R.drawable.scene40,R.drawable.scene41,R.drawable.scene42,R.drawable.scene43,R.drawable.scene44,R.drawable.scene45,R.drawable.scene46,R.drawable.scene47,R.drawable.scene48,R.drawable.scene49,R.drawable.scene50,R.drawable.scene51,R.drawable.scene52,R.drawable.scene53,R.drawable.scene54,R.drawable.scene55,R.drawable.scene56,R.drawable.scene57,R.drawable.scene58,R.drawable.scene59,R.drawable.scene60,R.drawable.scene61,R.drawable.scene62,R.drawable.scene63,R.drawable.scene64,R.drawable.scene65,R.drawable.scene66,R.drawable.scene67,R.drawable.scene68,R.drawable.scene69,R.drawable.scene70,R.drawable.scene71,R.drawable.scene72,R.drawable.scene73,R.drawable.scene74,R.drawable.scene75,R.drawable.scene76,R.drawable.scene77,R.drawable.scene78,R.drawable.scene79,R.drawable.scene80,R.drawable.scene81,R.drawable.scene82,R.drawable.scene83,R.drawable.scene84,R.drawable.scene85,R.drawable.scene86,R.drawable.scene87,R.drawable.scene88,R.drawable.scene89,R.drawable.scene90,R.drawable.scene91,R.drawable.scene92,R.drawable.scene93,R.drawable.scene94,R.drawable.scene95,R.drawable.scene96,R.drawable.scene97,R.drawable.scene98,R.drawable.scene99,R.drawable.scene100,R.drawable.scene101,R.drawable.scene102,R.drawable.scene103,R.drawable.scene104};
    private static final int[] WALL_MINI={R.drawable.mini1,R.drawable.mini2,R.drawable.mini3,R.drawable.mini4,R.drawable.mini5,R.drawable.mini6,R.drawable.mini7,R.drawable.mini8,R.drawable.mini9,R.drawable.mini10,R.drawable.mini11,R.drawable.mini12,R.drawable.mini13,R.drawable.mini14,R.drawable.mini15,R.drawable.mini16,R.drawable.mini17,R.drawable.mini18,R.drawable.mini19,R.drawable.mini20,R.drawable.mini21,R.drawable.mini22,R.drawable.mini23,R.drawable.mini24,R.drawable.mini25,R.drawable.mini26,R.drawable.mini27,R.drawable.mini28,R.drawable.mini29,R.drawable.mini30,R.drawable.mini31,R.drawable.mini32,R.drawable.mini33,R.drawable.mini34,R.drawable.mini35,R.drawable.mini36,R.drawable.mini37,R.drawable.mini38,R.drawable.mini39,R.drawable.mini40,R.drawable.mini41,R.drawable.mini42,R.drawable.mini43,R.drawable.mini44,R.drawable.mini45,R.drawable.mini46,R.drawable.mini47,R.drawable.mini48,R.drawable.mini49,R.drawable.mini50,R.drawable.mini51,R.drawable.mini52,R.drawable.mini53,R.drawable.mini54,R.drawable.mini55,R.drawable.mini56,R.drawable.mini57,R.drawable.mini58,R.drawable.mini59,R.drawable.mini60,R.drawable.mini61,R.drawable.mini62,R.drawable.mini63,R.drawable.mini64,R.drawable.mini65,R.drawable.mini66,R.drawable.mini67,R.drawable.mini68,R.drawable.mini69,R.drawable.mini70,R.drawable.mini71,R.drawable.mini72,R.drawable.mini73,R.drawable.mini74,R.drawable.mini75,R.drawable.mini76,R.drawable.mini77,R.drawable.mini78,R.drawable.mini79,R.drawable.mini80,R.drawable.mini81,R.drawable.mini82,R.drawable.mini83,R.drawable.mini84,R.drawable.mini85,R.drawable.mini86,R.drawable.mini87,R.drawable.mini88,R.drawable.mini89,R.drawable.mini90,R.drawable.mini91,R.drawable.mini92,R.drawable.mini93,R.drawable.mini94,R.drawable.mini95,R.drawable.mini96,R.drawable.mini97,R.drawable.mini98,R.drawable.mini99,R.drawable.mini100,R.drawable.mini101,R.drawable.mini102,R.drawable.mini103,R.drawable.mini104};
    private int wallIndex(){
        int base=prefs.getInt("continuum.sky",92);
        int hours=prefs.getInt("glide.hours",0);
        if(hours==0)return Relay.scene(base,0,0,0,WALL_NAMES.length);
        java.time.LocalDateTime now=java.time.LocalDateTime.now();
        return Relay.scene(base,hours,(int)now.toLocalDate().toEpochDay(),now.getHour(),WALL_NAMES.length);
    }
    private final Runnable wallClock=this::scheduleWallpaper;
    private void scheduleWallpaper(){
        timer.removeCallbacks(wallClock);
        if(isStopped || isDestroyed() || prefs.getInt("glide.hours",0)==0)return;
        int selected=wallIndex();
        if(active!=null && active.url.isEmpty() && wallLoaded!=selected && wallRequested!=selected && !address.hasFocus() && overviewWindow==null)display();
        java.time.LocalTime now=java.time.LocalTime.now();
        timer.postDelayed(wallClock,(3600L-now.toSecondOfDay()%3600)*1000);
    }
    private void wallpaperControls(){
        LinearLayout body=row(true);body.setPadding(dp(20),dp(8),dp(20),dp(6));
        int[] hours={0,1,6,24};
        String[] times={tr("Manual","Вручную"),tr("Every hour","Каждый час"),tr("Every six hours","Каждые 6 часов"),tr("Daily","Каждый день")};
        String[] speeds={tr("Still","Без движения"),tr("Slow","Медленно"),tr("Normal","Обычно"),tr("Fast","Быстро")};
        Spinner schedule=new Spinner(this),speed=new Spinner(this);
        schedule.setAdapter(new ArrayAdapter<>(this,android.R.layout.simple_spinner_dropdown_item,times));
        speed.setAdapter(new ArrayAdapter<>(this,android.R.layout.simple_spinner_dropdown_item,speeds));
        for(int i=0;i<hours.length;i++)if(hours[i]==prefs.getInt("glide.hours",0))schedule.setSelection(i);
        speed.setSelection(Math.max(0,Math.min(3,prefs.getInt("glide.speed",2))));
        CheckBox dim=new CheckBox(this);
        dim.setText(tr("Dim bright scenes","Затемнять яркие обои"));dim.setTextColor(WHITE);
        dim.setChecked(prefs.getBoolean("glide.dim",true));
        String rotation=tr("Change wallpaper","Менять обои"),motion=tr("Motion speed","Скорость движения");
        schedule.setContentDescription(rotation);speed.setContentDescription(motion);
        body.addView(text(rotation,14,MINT),FILL,dp(36));body.addView(schedule,FILL,dp(48));
        body.addView(text(motion,14,MINT),FILL,dp(36));body.addView(speed,FILL,dp(48));
        body.addView(dim,FILL,dp(56));
        ScrollView scroll=new ScrollView(this);scroll.addView(body,FILL,WRAP);
        showMenu(new AlertDialog.Builder(this).setTitle("Wallpaper Studio").setView(scroll)
            .setNegativeButton(android.R.string.cancel,null)
            .setPositiveButton(tr("Apply","Применить"),(d,n)->{
                prefs.edit().putInt("glide.hours",hours[Math.max(0,schedule.getSelectedItemPosition())])
                    .putInt("glide.speed",Math.max(0,speed.getSelectedItemPosition())).putBoolean("glide.dim",dim.isChecked()).apply();
                display();scheduleWallpaper();feedback();
            }));
    }
    private void wallpaperGallery(String title){
        final int selected=wallIndex();
        GridView grid=new GridView(this);
        grid.setNumColumns(wide?4:2);
        grid.setHorizontalSpacing(dp(8));grid.setVerticalSpacing(dp(10));
        grid.setPadding(dp(12),dp(10),dp(12),dp(12));
        grid.setClipToPadding(false);
        grid.setAdapter(new BaseAdapter(){
            @Override public int getCount(){return WALL_NAMES.length;}
            @Override public String getItem(int i){return WALL_NAMES[i];}
            @Override public long getItemId(int i){return i;}
            @Override public View getView(int i,View unused,ViewGroup parent){
                if(unused instanceof LinearLayout){
                    LinearLayout reuse=(LinearLayout)unused;
                    reuse.setActivated(i==selected);
                    reuse.setBackground(pill(i==selected?MINT:PANEL,14));
                    ((ImageView)reuse.getChildAt(0)).setImageResource(WALL_MINI[i]);
                    TextView caption=(TextView)reuse.getChildAt(1);
                    caption.setText(getItem(i));caption.setSelected(i==selected);
                    caption.setTextColor(i==selected?INK:WHITE);
                    return reuse;
                }
                LinearLayout tile=new LinearLayout(BrowserActivity.this);
                tile.setOrientation(LinearLayout.VERTICAL);
                tile.setPadding(dp(3),dp(3),dp(3),0);
                tile.setBackground(pill(i==selected?MINT:PANEL,14));
                tile.setActivated(i==selected);
                ImageView image=new ImageView(BrowserActivity.this);
                image.setBackground(pill(INK,11));image.setClipToOutline(true);
                image.setImageResource(WALL_MINI[i]);
                image.setScaleType(ImageView.ScaleType.CENTER_CROP);
                tile.addView(image,FILL,dp(wide?132:94));
                TextView label=text(getItem(i),13,i==selected?INK:WHITE);
                label.setSelected(i==selected);
                tile.addView(label,FILL,dp(36));
                return tile;
            }
        });
        AlertDialog dialog=new AlertDialog.Builder(this).setTitle(title).setView(grid)
            .setNeutralButton(tr("Schedule","Расписание"),(d,n)->wallpaperControls())
            .setPositiveButton("Lumen",null)
            .setNegativeButton(android.R.string.cancel,null).create();
        grid.setOnItemClickListener((parent,view,index,id)->{
            prefs.edit().putInt("continuum.sky",index).putInt("glide.hours",0).putInt("aurora36",0).apply();
            timer.removeCallbacks(wallClock);dialog.dismiss();display();feedback();
        });
        dialog.show();
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->grid.setSelection(92));
        if(prefs.contains("continuum.sky")) grid.setSelection(Math.max(0,selected-(wide?4:2)));
    }
    private Bitmap wallBitmap;
    private int wallLoaded=-1,wallRequested=-1,wallLight;
    private static int brightness(Bitmap art){
        long score=0;
        if(art==null)return 0;
        for(int x=1;x<16;x+=2)for(int y=1;y<16;y+=2){
            int p=art.getPixel(art.getWidth()*x/16,art.getHeight()*y/16);
            score+=Color.red(p)*21L+Color.green(p)*72L+Color.blue(p)*7L;
        }
        return (int)(score/6400);
    }
    private final java.util.concurrent.ExecutorService artwork=java.util.concurrent.Executors.newSingleThreadExecutor();
    private void auroraMenu36(){
        if(active.secret)return;
        String[] names={tr("Original","Обычный фон"),tr("Live","Живой"),tr("Still","Статичный")};
        showMenu(new AlertDialog.Builder(this).setTitle(tr("Polar lights","Полярное сияние"))
            .setSingleChoiceItems(names,prefs.getInt("aurora36",0),(d,n)->{
                prefs.edit().putInt("aurora36",n).apply();d.dismiss();
                if(active.url.isEmpty())display();
                if(prefs.getBoolean("oled",false)||finishIndex()==2)flash(tr("Turn off opaque mode and OLED to see the background","Для обоев отключите OLED и непрозрачный режим"));
                else if(!active.url.isEmpty())flash(tr("Saved for new tabs","Сохранено для новых вкладок"));
            }).setNegativeButton(android.R.string.cancel,null));
    }
    private float touchX36,touchY36;
    @Override public boolean dispatchTouchEvent(MotionEvent event){
        if(wallpaper34!=null&&wallpaper34.aurora==1){
            touchX36=event.getX()/Math.max(1,stage34.getWidth())-.5f;
            touchY36=event.getY()/Math.max(1,stage34.getHeight())-.5f;
        }
        return super.dispatchTouchEvent(event);
    }
    private class Sky extends View{
        final int aurora=prefs.getInt("aurora36",0);
        final Path ribbon=new Path();
        float shiftX,shiftY;
        final int[] night={0xff6d72ff,0xffbd6eff,0xff3deddb},day={0xff437dff,0xff5ad3ff,0xff7affcf},dusk={0xff7251ff,0xfff494d2,0xff54ddee};
        private void lights(Canvas c){
            boolean animate=aurora==1&&motionEnabled()&&!still;
            boolean live=animate&&!isStopped&&isShown()&&hasWindowFocus()&&!address.hasFocus();
            long now=SystemClock.uptimeMillis();
            if(live&&frame>0)phase+=Math.min(70,now-frame)*.001;
            frame=live?now:0;
            if(live){shiftX+=(touchX36-shiftX)*.12f;shiftY+=(touchY36-shiftY)*.12f;}
            float w=getWidth(),h=getHeight();
            int hour=java.time.LocalTime.now().getHour();
            int[] colors=hour<6||hour>=20?night:hour<16?day:dusk;
            double t=animate?phase:0;
            c.drawColor(0xff0a1024);
            paint.setStyle(Paint.Style.FILL);
            for(int j=0;j<90;j++){
                paint.setColor(Color.argb((int)(86+50*Math.cos(j+t)),204,224,255));
                c.drawCircle((float)(j*.61803399%1)*w,(float)((j+2)*.713519%1)*h,1.35f,paint);
            }
            for(int k=0;k<3;k++){
                paint.setStyle(Paint.Style.FILL);
                paint.setShader(new RadialGradient(w*(.18f+.32f*k),h*(.27f+.11f*k),Math.max(w,h)*.55f,colors[k]&0x60ffffff,Color.TRANSPARENT,Shader.TileMode.CLAMP));
                c.drawRect(0,0,w,h,paint);paint.setShader(null);
                paint.setStyle(Paint.Style.STROKE);paint.setColor(colors[k]);
                for(int i=0;i<32;i++){
                    double a=i/32.;
                    ribbon.rewind();
                    for(int j=0;j<=54;j++){
                        double u=j/54.;
                        double v=.34+.125*k+.17*Math.sin(6*u+.7*k+t*.42+shiftX)+.085*Math.cos(9*u+t*.29+1.6*k)
                            +a*a*(.19+.11*Math.sin(8*u+k+t*.55))+.13*shiftY;
                        if(j==0)ribbon.moveTo(0,(float)v*h);else ribbon.lineTo((float)u*w,(float)v*h);
                    }
                    paint.setAlpha((int)(60-55*a));paint.setStrokeWidth(Math.max(1,(float)(h*(.0011+.016*a))));c.drawPath(ribbon,paint);
                }
            }
            paint.setStyle(Paint.Style.FILL);paint.setAlpha(255);
            if(live&&!scheduled){scheduled=true;postOnAnimationDelayed(redraw,42);}
        }
        boolean still;
        final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
        final RectF rect=new RectF();
        Bitmap previous;
        long changedAt;
        final int sky=wallIndex();
        final boolean dim=prefs.getBoolean("glide.dim",true);
        final int speed=prefs.getInt("glide.speed",2);
        long frame;
        double phase;
        Sky(){
            super(BrowserActivity.this);
            if(aurora>0)return;
            if(wallLoaded==sky){wallRequested=-1;return;}
            if(wallRequested==sky)return;
            wallRequested=sky;
            artwork.execute(()->{
                BitmapFactory.Options opts=new BitmapFactory.Options();
                opts.inPreferredConfig=Bitmap.Config.ARGB_8888;
                Bitmap art=BitmapFactory.decodeResource(getResources(),WALL_ART[sky],opts);
                int light=brightness(art);
                runOnUiThread(()->{
                    if(isDestroyed() || wallRequested!=sky)return;
                    wallRequested=-1;
                    if(art==null)return;
                    previous=motionEnabled() && !still ? wallBitmap : null;
                    changedAt=SystemClock.uptimeMillis();
                    wallLoaded=sky;wallBitmap=art;wallLight=light;
                    if(active!=null && addressGlass!=null)updateGlass();
                    invalidate();content.invalidate();
                    for(Sky v:new java.util.ArrayList<>(skyViews))if(v!=null)v.invalidate();
                });
            });
        }
        @Override protected void onAttachedToWindow(){super.onAttachedToWindow();skyViews.add(this);}
        @Override protected void onDetachedFromWindow(){skyViews.remove(this);removeCallbacks(redraw);super.onDetachedFromWindow();}
        @Override protected void onDraw(Canvas c){
            c.drawColor(INK);
            if(aurora>0){lights(c);return;}
            if(wallBitmap==null)return;
            boolean animated=!still && speed>0 && motionEnabled();
            boolean live=animated && !address.hasFocus() && !isStopped && hasWindowFocus() && isShown();
            long now=SystemClock.uptimeMillis();
            if(live && frame>0)phase+=Math.min(66,now-frame)*Math.PI/60000*(speed==1?.5:speed==3?1.65:1);
            frame=live?now:0;
            double t=animated?phase:0;
            float w=getWidth(),h=getHeight(),scale=Math.max(w/wallBitmap.getWidth(),h/wallBitmap.getHeight())*(animated?1.055f:1f);
            float dw=scale*wallBitmap.getWidth(),dh=scale*wallBitmap.getHeight();
            float x=(w-dw)*.5f+w*.021f*(float)Math.sin(t*3), y=(h-dh)*.5f+h*.017f*(float)Math.sin(t*2);
            rect.set(x,y,x+dw,y+dh);
            float mix=live && previous!=null ? Math.min(1f,(now-changedAt)/360f) : 1f;
            paint.setAlpha(255);
            if(mix<1f) {
                c.drawBitmap(previous,null,rect,paint);
                paint.setAlpha(Math.round(255*mix*mix*(3-2*mix)));
            } else previous=null;
            c.drawBitmap(wallBitmap,null,rect,paint);
            paint.setAlpha(255);
            c.drawColor(Relay.shade(wallLight,dim)<<24);
            if(animated){
                int radius=dp(1);
                for(int j=1;j<=40;j++){
                    paint.setColor(Color.argb((int)(66+56*Math.sin(t*4+j)),255,255,255));
                    c.drawCircle(w*(float)(.5+.5*Math.cos(j*53+t)),h*(float)(.5+.5*Math.sin(j*19+t)),radius,paint);
                }
                if(live && !scheduled){
                    scheduled=true;
                    if(mix<1f)postOnAnimation(redraw);else postOnAnimationDelayed(redraw,speed==1?55:28);
                }
            }
        }
        private boolean scheduled;
        private final Runnable redraw=()->{scheduled=false;invalidate();};
        @Override public void onWindowFocusChanged(boolean focused){super.onWindowFocusChanged(focused);invalidate();}
    }
    private final java.util.Set<Sky> skyViews=new java.util.HashSet<>();

    private void shareLink(String link){
        if(active.secret || !Relay.entry(link,-1,0) || !allowed(link))return;
        Intent share=new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,link);
        try{startActivity(Intent.createChooser(share,tr("Share link","Поделиться ссылкой")));}
        catch(ActivityNotFoundException e){flash(tr("No sharing apps available","Нет доступных приложений"));}
    }
    private final Connect connect=new Connect();
    @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);handleLink(intent);}
    private void handleLink(Intent intent){
        if(intent==null)return;
        if(Intent.ACTION_SEND.equals(intent.getAction())){
            intent.setAction(Intent.ACTION_MAIN);
            if(active.secret || !"text/plain".equals(intent.getType()))return;
            // Extract one HTTPS string. Never forward the sender's Intent,
            // ClipData, URI grants or arbitrary extras to another app.
            String input;
            try{
                input=intent.getStringExtra(Intent.EXTRA_TEXT);
                intent.removeExtra(Intent.EXTRA_TEXT);
            }
            catch(RuntimeException malformed){return;}
            String url=Relay.sharedLink(input);
            if(!allowed(url)){flash(tr("Share one HTTPS link","Поделитесь одной HTTPS-ссылкой"));return;}
            if(overviewWindow!=null)overviewWindow.dismiss();
            showMenu(new AlertDialog.Builder(this).setTitle(tr("Shared link","Ссылка из приложения"))
                .setMessage(url).setNegativeButton(android.R.string.cancel,null)
                .setNeutralButton(tr("Save for later","На потом"),(d,n)->connect.enqueue(url,0,0))
                .setPositiveButton(tr("Open","Открыть"),(d,n)->connect.openReceived(url)));
            return;
        }
        if(SearchWidget.ACTION.equals(intent.getAction())){
            intent.setAction(Intent.ACTION_MAIN);
            if(!active.secret){open();address.post(this::focusAddress);}
            return;
        }
        Uri u=intent.getData();
        if(Intent.ACTION_VIEW.equals(intent.getAction()) && u!=null && "vanta".equals(u.getScheme()) && "pair".equals(u.getHost()) && !active.secret){
            if(connect.busy){flash(tr("Finish the current transfer first","Сначала завершите передачу"));return;}
            intent.setData(null);
            if(connect.paired()){
                showMenu(new AlertDialog.Builder(this).setTitle(tr("Replace current connection?","Сменить подключение?"))
                    .setNegativeButton(android.R.string.cancel,null)
                    .setPositiveButton(android.R.string.ok,(d,n)->{
                        if(active.secret||connect.busy)return;
                        connect.reset();connect.code=u.toString();connect.show();
                    }));
                return;
            }
            connect.reset();connect.code=u.toString();connect.show();
        }
    }
    @Override protected void onActivityResult(int request,int result,Intent i){
        super.onActivityResult(request,result,i);
        if(request==Files39.PICK||request==Files39.PICK+1){
            if(result==RESULT_OK&&i!=null&&files39!=null)files39.load(request-Files39.PICK,i.getData());return;
        }
        if(request==INSPECT38){if(result==RESULT_OK&&i!=null)inspect38(i.getData());return;}
        if(request==EXPORT34){exported34(result==RESULT_OK&&i!=null?i.getData():null);return;}
        if(request==OPEN_PROJECT||request==SAVE_PROJECT){projectFile(request,result==RESULT_OK&&i!=null?i.getData():null);return;}
        if(request==PhotoSave.REQUEST){photos.result(result==RESULT_OK&&i!=null?i.getData():null);return;}
        if(request==19 && result==RESULT_OK && i!=null && i.getData()!=null)connect.largeDestination(i.getData());
        if(request==16){
            byte[] data=connect.pending;connect.pending=null;
            if(result==RESULT_OK && data!=null && i!=null && i.getData()!=null && "content".equals(i.getData().getScheme()) && !active.secret){
                new Thread(()->{
                    try(java.io.OutputStream out=getContentResolver().openOutputStream(i.getData(),"wt")){out.write(data);}
                    catch(Exception e){runOnUiThread(()->flash(tr("Save failed","Не удалось сохранить файл")));}
                }).start();
            }
        }
        if(request==15 && result==RESULT_OK && i!=null && !active.secret && connect.client.equals(connect.pickingFor) && connect.paired())connect.upload(i);
    }
    void prisma42(String value){
        if(active.secret||!connect.paired()||!connect.canQueue42)return;
        String id=connect.client,peer=connect.peer;
        LinearLayout card=row(true);card.setPadding(dp(15),dp(17),dp(15),dp(5));
        ScrollView scroll=new ScrollView(this);scroll.addView(card);
        TextView tag=timeText("VANTA LINK   /   WINDOWS",12,MINT);
        tag.setTypeface(Typeface.DEFAULT_BOLD);card.addView(tag,FILL,WRAP);
        TextView title=timeText("Prisma",26,WHITE);title.setTypeface(Typeface.DEFAULT_BOLD);card.addView(title,FILL,WRAP);
        card.addView(timeText(tr("PC","ПК")+"   ·   "+(peer.isEmpty()?id.substring(0,6):peer.substring(0,Math.min(10,peer.length()))),14,FAINT),FILL,WRAP);
        EditText link=new EditText(this);
        link.setTextColor(WHITE);link.setHintTextColor(0xffbec6d8);link.setHint("https://example.org/file.zip");
        link.setContentDescription("Prisma HTTPS");
        link.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_URI|InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        link.setMaxLines(5);link.setTextSize(15);link.setPadding(dp(12),dp(14),dp(12),dp(14));
        link.setTextDirection(View.TEXT_DIRECTION_LTR);link.setBackground(lens(16,0xff293949,215));
        link.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
        card.addView(link,FILL,WRAP);
        TextView destination=timeText("",14,MINT);card.addView(destination,FILL,WRAP);
        if(!Prisma42.host(active.url).isEmpty())card.addView(chip34(tr("Use current tab","Из текущей вкладки"),false,()->{
            if(!active.secret)link.setText(active.url);
        }),FILL,dp(44));
        card.addView(timeText(tr("Only the address is sent. Review it on Windows and choose VANTA or Prism. Start the download there.",
            "Отправится только адрес. На ПК проверьте его и выберите VANTA или Prism. Загрузка останется на паузе."),14,FAINT),FILL,WRAP);
        if(!connect.receipt42.isEmpty()){
            TextView last=timeText(connect.receipt42,14,MINT);last.setBackground(pill(0x302fe9c8,14));card.addView(last,FILL,WRAP);
        }
        AlertDialog box=showMenu(new AlertDialog.Builder(this).setView(scroll).setNegativeButton(android.R.string.cancel,null)
            .setPositiveButton(tr("Send to PC","На компьютер"),(d,n)->{
                String data=link.getText().toString().trim();
                if(!active.secret&&!Prisma42.host(data).isEmpty()&&id.equals(connect.client)&&peer.equals(connect.peer)
                    &&connect.canQueue42&&connect.paired()&&!connect.busy)connect.send("prisma","Prisma",data);
                else flash(tr("Check the link and reconnect","Проверьте ссылку и подключение"));
            }));
        box.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        link.addTextChangedListener(new TextWatcher(){
            public void beforeTextChanged(CharSequence s,int start,int count,int after){}
            public void onTextChanged(CharSequence s,int start,int before,int count){}
            public void afterTextChanged(android.text.Editable s){
                String host=Prisma42.host(s.toString().trim());
                box.getButton(-1).setEnabled(!host.isEmpty());
                destination.setText(host.isEmpty()?tr("Direct HTTPS file link without parameters or credentials","Прямая HTTPS-ссылка на файл без параметров и логина"):"HTTPS   ·   "+host);
                destination.setTextColor(host.isEmpty()?FAINT:MINT);
            }
        });
        link.setText(value);
    }
    void reviewClip40(String value,boolean sending){
        if(active.secret)return;
        if(!Clip40.allowed(value)){
            flash(tr("Check the text for codes or secrets. Limit 4,096 characters.","Проверьте текст на коды и секреты. Лимит 4 096 символов."));
            return;
        }
        String id=connect.client,peer=connect.peer;
        LinearLayout card=row(true);
        card.setPadding(dp(20),dp(22),dp(20),dp(8));
        TextView tag=text("VANTA   /   CLIPBOARD",13,MINT);
        tag.setTypeface(Typeface.DEFAULT_BOLD);card.addView(tag,FILL,dp(34));
        TextView title=text(sending?tr("Send to Windows?","Отправить на ПК?"):tr("From Windows","С компьютера"),22,WHITE);
        title.setTypeface(Typeface.DEFAULT_BOLD);card.addView(title,FILL,dp(51));
        TextView detail=text((peer.isEmpty()?"VANTA Link 5":peer.substring(0,Math.min(10,peer.length())))+"    ·    "+value.length()+" / 4096",13,FAINT);
        card.addView(detail,FILL,dp(38));
        ScrollView scroll=new ScrollView(this);
        TextView copy=text("",16,WHITE);copy.setSingleLine(false);copy.setMaxLines(Integer.MAX_VALUE);
        copy.setGravity(Gravity.START|Gravity.TOP);copy.setPadding(dp(14),dp(14),dp(14),dp(14));
        copy.setText(value);copy.setTextDirection(View.TEXT_DIRECTION_FIRST_STRONG);
        scroll.setBackground(lens(16,0xff293949,215));scroll.addView(copy);
        card.addView(scroll,FILL,dp(128));
        TextView hint=text(sending?tr("Check the recipient and text. Never send codes.","Проверьте получателя и текст. Не отправляйте коды."):tr("Copy only if you trust the sender.","Копируйте только от знакомого отправителя."),13,FAINT);
        hint.setSingleLine(false);card.addView(hint,FILL,dp(66));
        AlertDialog review=showMenu(new AlertDialog.Builder(this).setView(card)
            .setNegativeButton(android.R.string.cancel,null)
            .setPositiveButton(sending?tr("Send","Отправить"):tr("Copy","Копировать"),(d,n)->{
                if(active.secret||!id.equals(connect.client)||!peer.equals(connect.peer))return;
                if(sending){
                    if(connect.paired()&&!connect.busy)connect.send("text","VANTA Clipboard",Clip40.encode(value));
                    else flash(tr("Reconnect to your PC","Подключитесь к ПК заново"));
                }else{
                    getSystemService(android.content.ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("VANTA",value));
                    flash(tr("Copied","Скопировано"));
                }
            }));
        review.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
    }
    private final class Connect{
        String code="",state="";volatile String client=java.util.UUID.randomUUID().toString();
        boolean busy=false;
        String receipt42="";boolean canQueue42;long withdrawSeq;
        String peer="",pickingFor="";
        private static final String INBOX="glide.inbox",PEERS="glide.peers";
        private static final long KEEP=7L*24*3600*1000;
        private JSONArray queued(String skip){
            JSONArray result=new JSONArray();
            try{
                JSONArray list=new JSONArray(prefs.getString(INBOX,"[]"));
                long now=System.currentTimeMillis();
                for(int i=0;i<list.length()&&result.length()<30;i++){
                    JSONObject row=list.optJSONObject(i);
                    if(row==null)continue;
                    String url=row.optString("url");
                    long saved=row.optLong("at");
                    if(allowed(url) && Relay.entry(url,-1,0) && !url.equals(skip) && saved>now-KEEP && saved<=now &&
                        Relay.position(row.optDouble("ratio"),row.optDouble("seconds")))result.put(row);
                }
            }catch(JSONException invalid){return result;}
            return result;
        }
        private void storeInbox(JSONArray list){
            if(active.secret)return;
            if(list.length()==0)prefs.edit().remove(INBOX).apply();
            else prefs.edit().putString(INBOX,list.toString()).apply();
            if(active.url.isEmpty())display();
        }
        private void enqueue(String url,double ratio,double seconds){
            if(active.secret || !allowed(url) || !Relay.entry(url,-1,0) || !Relay.position(ratio,seconds))return;
            try{
                JSONArray old=queued(url);
                JSONArray list=new JSONArray().put(new JSONObject().put("url",url).put("at",System.currentTimeMillis())
                    .put("ratio",ratio).put("seconds",seconds));
                for(int j=0;j<Math.min(29,old.length());j++)list.put(old.getJSONObject(j));
                storeInbox(list);
                feedback();flash(tr("Saved to Inbox for seven days","Во входящих на семь дней"));
            }catch(JSONException invalid){flash(tr("Could not save link","Не удалось сохранить ссылку"));}
        }
        private void inbox(){
            if(active.secret)return;
            JSONArray list=queued("");
            storeInbox(list);
            String[] labels=new String[list.length()];
            for(int i=0;i<list.length();i++){
                JSONObject entry=list.optJSONObject(i);
                int time=(int)entry.optDouble("seconds"),pct=(int)Math.round(entry.optDouble("ratio")*100);
                labels[i]=(time>0?android.text.format.DateUtils.formatElapsedTime(time)+"  ·  ":pct>0?pct+"%  ·  ":"")+entry.optString("url");
            }
            AlertDialog.Builder menu=new AlertDialog.Builder(BrowserActivity.this).setTitle(tr("Inbox · 7 days","Входящие · 7 дней"))
                .setNegativeButton(tr("Done","Готово"),null);
            if(labels.length==0)menu.setMessage(tr("Save shared links here to read later.","Сохраняйте здесь ссылки, чтобы прочитать их позже."));
            else menu.setItems(labels,(d,n)->{
                if(active.secret)return;
                JSONObject row=list.optJSONObject(n);String url=row.optString("url");
                showMenu(new AlertDialog.Builder(BrowserActivity.this).setTitle(tr("Saved link","Сохранённая ссылка")).setMessage(url)
                    .setPositiveButton(tr("Continue","Продолжить"),(x,j)->resume(url,row.optDouble("ratio"),row.optDouble("seconds")))
                    .setNeutralButton(tr("Remove","Удалить"),(x,j)->{storeInbox(queued(url));inbox();})
                    .setNegativeButton(tr("Back","Назад"),(x,j)->inbox()));
            });
            menu.setNeutralButton(tr("Devices","Устройства"),(d,n)->devices());
            showMenu(menu);
        }
        private boolean known(String key){
            return !key.isEmpty() && prefs.getStringSet(PEERS,java.util.Collections.emptySet()).contains(key);
        }
        private void devices(){
            if(active.secret)return;
            ArrayList<String> keys=new ArrayList<>(prefs.getStringSet(PEERS,java.util.Collections.emptySet()));
            keys.removeIf(k->Relay.peer("paired",k).isEmpty());
            if(paired()&&!peer.isEmpty()&&!known(peer))keys.add(0,peer);
            String[] names=new String[keys.size()];
            for(int n=0;n<keys.size();n++){
                String key=keys.get(n);
                names[n]=(key.equals(peer)&&paired()?"●  ":"")+key.substring(0,10)+"   ·   "+
                    (known(key)?tr("Forget","Забыть"):tr("Remember PC","Запомнить ПК"));
            }
            AlertDialog.Builder menu=new AlertDialog.Builder(BrowserActivity.this).setTitle(tr("Recognized PCs","Знакомые ПК"))
                .setNegativeButton(tr("Done","Готово"),null);
            if(keys.isEmpty())menu.setMessage(tr("Pair with a Lumen PC to remember it.","Подключитесь к ПК с Lumen, чтобы запомнить его."));
            else menu.setItems(names,(d,n)->{
                String key=keys.get(n);boolean remove=known(key);
                showMenu(new AlertDialog.Builder(BrowserActivity.this).setTitle(names[n])
                    .setMessage(tr("Only a recognition label is saved. Every new connection needs a QR code and approval.",
                        "Сохраняется лишь метка устройства. Каждое новое подключение требует QR-код и подтверждение."))
                    .setNegativeButton(android.R.string.cancel,null)
                    .setPositiveButton(android.R.string.ok,(x,j)->{
                        if(active.secret)return;
                        java.util.HashSet<String> updated=new java.util.HashSet<>(prefs.getStringSet(PEERS,java.util.Collections.emptySet()));
                        if(remove)updated.remove(key);
                        else if(key.equals(peer)&&paired()&&updated.size()<20)updated.add(key);
                        else{flash(tr("Check connection or forget an old PC","Проверьте соединение или удалите старый ПК"));return;}
                        prefs.edit().putStringSet(PEERS,updated).apply();
                        if(remove&&key.equals(peer))reset();
                        devices();
                    }));
            });
            showMenu(menu);
        }
        private void resume(String url,double ratio,double seconds){
            if(active.secret || !allowed(url) || !Relay.entry(url,-1,0) || !Relay.position(ratio,seconds))return;
            Tab tab=new Tab();tab.url=url;
            if(ratio>0||seconds>0){tab.resumeUrl=url;tab.resumeRatio=ratio;tab.resumeTime=seconds;}
            tabs.add(tab);switchTo(tab);
        }
        JSONObject offer;
        AlertDialog dialog;
        private final ArrayList<String> events=new ArrayList<>();
        private final ArrayList<String> received=new ArrayList<>(), live=new ArrayList<>();
        private boolean visible,sharing;
        private int refreshTicket;
        private final Runnable watch=()->{
            if(!watching())return;
            if(!busy && dialog.getWindow().getDecorView().hasWindowFocus())request("poll","","","",true);
            else schedule();
        };
        private boolean paired(){
            return !code.isEmpty() && ("paired".equals(state)||"sent".equals(state)||"busy".equals(state)||"limit".equals(state));
        }
        private boolean watching(){
            return visible && !active.secret && dialog!=null && dialog.isShowing() && (paired()||"pending".equals(state));
        }
        private void schedule(){
            timer.removeCallbacks(watch);
            if(watching())timer.postDelayed(watch,eco()?6000:3200);
        }
        private void stopWatching(){
            refreshTicket++;
            timer.removeCallbacks(watch);
            sharing=false;live.clear();
        }
        private void onVisibility(boolean shown){
            visible=shown;
            if(!shown){
                stopWatching();
                if(dialog!=null && !state.isEmpty()){dialog.dismiss();dialog=null;}
            }else schedule();
        }
        private void remember(String url){
            if(active.secret)return;
            received.remove(url);received.add(0,url);
            if(received.size()>Relay.MAX_TABS)received.remove(received.size()-1);
        }
        private void addresses(String title,ArrayList<String> source){
            String[] urls=source.toArray(new String[0]);String session=client;
            showMenu(new AlertDialog.Builder(BrowserActivity.this).setTitle(title)
                .setItems(urls,(d,i)->{
                    if(active.secret || !session.equals(client))return;
                    openReceived(urls[i]);
                }).setNegativeButton(tr("Back","Назад"),(d,n)->show()));
        }
        private void openReceived(String url){
            if(active.secret || !allowed(url) || !Relay.entry(url,-1,0))return;
            Tab t=new Tab();t.url=url;tabs.add(t);remember(url);switchTo(t);
        }
        private JSONArray listing(){
            JSONArray links=new JSONArray();
            if(sharing && paired() && !active.secret)for(Tab t:tabs){
                if(!t.secret && allowed(t.url) && Relay.entry(t.url,-1,links.length()))links.put(t.url);
                if(links.length()==Relay.MAX_TABS)break;
            }
            return links;
        }
        private ArrayList<String> offeredTabs(JSONObject reply){
            ArrayList<String> urls=new ArrayList<>();
            JSONArray list=reply.optJSONArray("tabs");
            if(list==null || list.length()>Relay.MAX_TABS || !"paired".equals(reply.optString("state")))return urls;
            for(int i=0;i<list.length();i++){
                if(!(list.opt(i) instanceof String url) || !allowed(url) || !Relay.entry(url,-1,i))return new ArrayList<>();
                urls.add(url);
            }
            return urls;
        }
        private void sendBranch(Tab root){
            if(!paired() || active.secret || root.secret || !tabs.contains(root))return;
            String id=client;
            try{
                JSONArray list=new JSONArray();
                java.util.IdentityHashMap<Tab,Integer> indices=new java.util.IdentityHashMap<>();
                ArrayList<String> review=new ArrayList<>();
                for(Tab t:branch(root)){
                    if(t.secret || t.url.isEmpty())continue;
                    int parent=indices.getOrDefault(t.parent,-1);
                    if(!allowed(t.url)||!Relay.entry(t.url,parent,list.length()))throw new JSONException("Invalid branch");
                    indices.put(t,list.length());
                    list.put(new JSONObject().put("url",t.url).put("parent",parent));
                    review.add((parent<0?"":"↳  ")+t.url);
                }
                String data=list.toString();
                if(list.length()==0 || !Relay.fits(data))throw new JSONException("Invalid branch");
                showMenu(new AlertDialog.Builder(BrowserActivity.this).setTitle("VANTA Trails · "+list.length())
                    .setMessage(TextUtils.join("\n",review)).setNegativeButton(android.R.string.cancel,null)
                    .setPositiveButton(tr("Send branch","Передать ветку"),(d,n)->{
                        if(!active.secret && client.equals(id) && paired())send("trail","VANTA Trails",data);
                    }));
            }catch(JSONException bad){flash(tr("Choose up to 50 HTTPS pages","Выберите до 50 HTTPS-страниц"));}
        }
        private void record(String direction,String kind){
            events.add(0,direction+"  "+kind+"  ·  "+android.text.format.DateFormat.getTimeFormat(BrowserActivity.this).format(new java.util.Date()));
            if(events.size()>10)events.remove(events.size()-1);
        }
        void reset(){
            events.clear();received.clear();stopWatching();
            if(dialog!=null)dialog.dismiss();
            code="";client=java.util.UUID.randomUUID().toString();state="";busy=false;offer=null;
            peer="";pickingFor="";waitingSeq=0;pending=null;receipt42="";canQueue42=false;withdrawSeq=0;
        }
        void show(){
            if(isDestroyed() || isFinishing() || active.secret)return;
            if(dialog!=null){AlertDialog old=dialog;dialog=null;old.dismiss();}
            AlertDialog.Builder b=new AlertDialog.Builder(BrowserActivity.this).setTitle("VANTA Link 5");
            if(state.isEmpty()){
                EditText key=new EditText(BrowserActivity.this);
                key.setSingleLine();key.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);
                key.setHint("vanta://pair");key.setText(code);
                key.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
                String ip=Uri.parse(code).isHierarchical()?Uri.parse(code).getQueryParameter("ip"):null;
                b.setView(key).setMessage(tr("Scan with Camera or paste the QR link from your PC.","Отсканируйте камерой QR-код на ПК или вставьте ссылку.")+(ip==null?"":"\n"+ip))
                    .setPositiveButton(tr("Connect","Подключить"),(d,i)->{code=key.getText().toString().trim();poll();})
                    .setNeutralButton(tr("Inbox","Входящие"),(d,i)->inbox())
                    .setNegativeButton(android.R.string.cancel,(d,i)->reset());
            }else{
                ArrayList<String> items=new ArrayList<>();
                ArrayList<Runnable> tasks=new ArrayList<>();
                String status=switch(state){
                    case "pending"->tr("Approve on Windows","Подтвердите на ПК");
                    case "paired"->tr("Connected","Подключено");
                    case "sent"->tr("Awaiting recipient","Ожидание получателя");
                    case "busy"->tr("Another transfer is pending","Есть активная передача");
                    case "limit"->tr("Check file size or format","Проверьте размер или формат");
                    default->tr("Check link and Wi-Fi","Проверьте ссылку и Wi-Fi");
                };
                items.add(client.substring(0,6).toUpperCase(Locale.ROOT)+"  ·  "+status+"  ·  "+tr("Refresh","Обновить"));tasks.add(this::poll);
                if(paired()&&!receipt42.isEmpty()){
                    items.add(receipt42);tasks.add(this::poll);
                }
                if(paired()&&withdrawSeq>0){
                    long id=withdrawSeq;
                    items.add(tr("Withdraw request","Отозвать запрос")+"  ·  #"+id);
                    tasks.add(()->{if(withdrawSeq==id)request("withdraw42","","","");});
                }
                if(paired()&&canQueue42){
                    items.add(tr("Prisma  ·  Send a download to PC","Prisma  ·  Загрузка на ПК"));
                    tasks.add(()->prisma42(Prisma42.host(active.url).isEmpty()?"":active.url));
                }
                items.add(tr("Inbox","Входящие")+"  ·  "+queued("").length());tasks.add(this::inbox);
                if(!peer.isEmpty()&&paired()){
                    items.add((known(peer)?tr("Known PC","Знакомый ПК"):tr("New PC","Новый ПК"))+"  ·  "+peer.substring(0,10));
                    tasks.add(this::devices);
                }
                if(!events.isEmpty()){
                    items.add(tr("Session activity","За сеанс")+" · "+events.size());
                    tasks.add(()->new AlertDialog.Builder(BrowserActivity.this).setTitle("VANTA Link")
                        .setMessage(TextUtils.join("\n",events)).setPositiveButton(android.R.string.ok,(d,n)->show()).show());
                }
                if(offer!=null){
                    items.add(("resume".equals(offer.optString("kind"))?tr("Continue","Продолжить"):tr("Accept","Принять"))+" · "+offer.optString("kind")+" · "+offer.optString("title")+" ("+offer.optInt("size")+" B)");
                    JSONObject prompt=offer;
                    tasks.add(()->{
                        if(offer!=prompt || active.secret)return;
                        if("resume".equals(prompt.optString("kind"))||"link".equals(prompt.optString("kind"))){
                            showMenu(new AlertDialog.Builder(BrowserActivity.this).setTitle(tr("Open on this device?","Открыть на этом устройстве?"))
                                .setMessage(prompt.optString("title")).setNegativeButton(android.R.string.cancel,null)
                                .setNeutralButton(tr("Save for later","На потом"),(d,n)->{
                                    if(offer==prompt && !active.secret)request("take","","","",false,true);
                                })
                                .setPositiveButton(tr("Continue","Продолжить"),(d,n)->{
                                    if(offer==prompt && !active.secret)request("take","","","");
                                }));
                            return;
                        }
                        if(!"large".equals(offer.optString("kind"))){request("take","","","");return;}
                        waitingSeq=offer.optLong("seq");
                        String name=offer.optString("title","Vanta.bin").replaceAll("[^a-zA-Z0-9._ -]","_");
                        try{startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                            .setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE,"Vanta-"+name),19);}
                        catch(ActivityNotFoundException e){flash(tr("File picker unavailable","Выбор файла недоступен"));}
                    });
                    items.add(tr("Decline","Отклонить"));tasks.add(()->request("reject","","",""));
                }
                if(paired()){
                    if(!live.isEmpty()){
                        String title=tr("Open on Windows","Открыты на ПК");
                        items.add(title+" · "+live.size());tasks.add(()->addresses(title,live));
                    }
                    if(!received.isEmpty()){
                        String title=tr("Received tabs","Полученные вкладки");
                        items.add(title+" · "+received.size());tasks.add(()->addresses(title,received));
                    }
                    items.add((sharing?"✓  ":"")+tr("Show my tabs","Показывать мои вкладки"));
                    tasks.add(()->{
                        if(sharing){
                            sharing=false;show();request("poll","","","",true);
                        }else{
                            String id=client;
                            showMenu(new AlertDialog.Builder(BrowserActivity.this).setTitle(tr("Show my tabs","Показывать мои вкладки"))
                                .setMessage(tr("Share up to 50 regular HTTPS addresses with Windows while Link is open. They expire within 12 seconds after closing.",
                                    "Показывать на ПК до 50 адресов обычных вкладок HTTPS, пока открыт Link. После закрытия они исчезнут за 12 секунд."))
                                .setNegativeButton(android.R.string.cancel,(d,n)->show())
                                .setPositiveButton(tr("Allow","Разрешить"),(d,n)->{
                                    if(!active.secret && id.equals(client) && paired()){sharing=true;show();request("poll","","","",true);}
                                }));
                        }
                    });
                    if(allowed(active.url)){
                        items.add(tr("Send branch","Передать ветку"));tasks.add(()->sendBranch(active));
                        if(active.page!=null&&allowed(active.url)){
                        items.add(tr("Send with reading or video position","Передать с позицией чтения или видео"));
                        tasks.add(()->{
                            Tab source=active;String url=source.url;String recipient=client;
                            if(source.secret||source.page==null)return;
                            source.page.evaluateJavascript("[Math.max(0,Math.min(1,scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight))),document.querySelector('video')?.currentTime||0]",v->{
                                if(active!=source||source.secret||!url.equals(source.url)||!client.equals(recipient))return;
                                try{JSONArray values=new JSONArray(v);
                                    send("resume",source.title,new JSONObject().put("url",url).put("ratio",values.getDouble(0)).put("seconds",values.getDouble(1)).toString());
                                }catch(Exception e){flash(tr("Position unavailable","Позиция недоступна"));}
                            });
                        });
                    }
                    items.add(tr("Send current tab","Отправить вкладку"));tasks.add(()->send("link",active.title,active.url));
                    }
                    final String label=active.group;
                    ArrayList<String> groupLinks=new ArrayList<>();
                    for(Tab tab:tabs){
                        if(!tab.secret && (label.isEmpty() || label.equals(tab.group)) && allowed(tab.url))groupLinks.add(tab.url);
                    }
                    if(!groupLinks.isEmpty()){
                        items.add((label.isEmpty()?tr("Send all regular tabs","Отправить обычные вкладки"):tr("Send group","Отправить группу")+" · "+label)+" ("+groupLinks.size()+")");
                        tasks.add(()->{
                            if(groupLinks.size()>50){flash(tr("Limit of 50 tabs","Максимум 50 вкладок"));return;}
                            String title=label.isEmpty()?tr("Tab group","Группа вкладок"):label;
                            new AlertDialog.Builder(BrowserActivity.this).setTitle(title).setMessage(TextUtils.join("\n",groupLinks))
                                .setNegativeButton(android.R.string.cancel,null)
                                .setPositiveButton(tr("Send","Отправить"),(d,n)->send("group",title,new JSONArray(groupLinks).toString())).show();
                        });
                    }
                    Workspace33 project=projectNow();
                    if(!project.pages.isEmpty()){
                        items.add(tr("Send project","Передать проект")+" · "+project.pages.size());
                        tasks.add(()->{
                            try{reviewProject(project.encode(null,false),"VANTA Link 5 · "+peer,-1,true);}
                            catch(JSONException invalid){projectError();}
                        });
                    }
                    items.add(tr("Share appearance","Передать оформление"));
                    tasks.add(()->send("text","Lumen","VANTA:L4:"+(wallIndex()+1)+":"+finishIndex()));
                    items.add(tr("Send text","Отправить текст"));tasks.add(()->{
                        EditText t=new EditText(BrowserActivity.this);
                        new AlertDialog.Builder(BrowserActivity.this).setView(t).setPositiveButton(tr("Send","Отправить"),(d,i)->send("text","Text",t.getText().toString())).show();
                    });
                    items.add(tr("Share clipboard","Поделиться буфером обмена"));tasks.add(()->{
                        android.content.ClipboardManager clipboard=getSystemService(android.content.ClipboardManager.class);
                        ClipData clip=clipboard.getPrimaryClip();
                        if(clip==null || clip.getItemCount()==0 || clip.getItemAt(0).getText()==null){flash(tr("No text","Нет текста"));return;}
                        String text=clip.getItemAt(0).getText().toString();
                        reviewClip40(text,true);
                    });
                    items.add(tr("Send bookmarks","Отправить закладки"));tasks.add(()->send("marks","Bookmarks",new JSONArray(marks.subList(0,Math.min(500,marks.size()))).toString()));
                    items.add(tr("File · 100 MiB or batch · 8 MiB","Файл до 100 МиБ или пакет до 8 МиБ"));
                    tasks.add(()->{
                        pickingFor=client;
                        try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true).setType("*/*").addCategory(Intent.CATEGORY_OPENABLE),15);}
                        catch(ActivityNotFoundException e){flash(tr("File picker unavailable","Выбор файла недоступен"));}
                    });
                }
                b.setItems(items.toArray(new String[0]),(d,n)->tasks.get(n).run())
                    .setNegativeButton(tr("Disconnect","Отключиться"),(d,i)->reset());
            }
            AlertDialog shown=dialog=b.create();
            shown.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            shown.setOnDismissListener(d->{if(dialog==shown){dialog=null;stopWatching();}});
            shown.show();
            schedule();
        }
        // Keep only one decoded 1 MiB block in memory. Confirm the destination
        // before asking the desktop for any bytes.
        long waitingSeq;
        void largeDestination(Uri dest){
            if(offer==null || offer.optLong("seq")!=waitingSeq || busy || active.secret || !"content".equals(dest.getScheme()))return;
            int total=offer.optInt("size");
            if(total<=8388608 || total>104857600)return;
            streamFile(dest,null,total,false);
        }
        void streamFile(Uri uri,String title,int total,boolean upload){
            if(busy||active.secret||isDestroyed())return;
            busy=true;
            String id=client,link=code;
            long seq=waitingSeq;
            ProgressBar meter=new ProgressBar(BrowserActivity.this,null,android.R.attr.progressBarStyleHorizontal);
            meter.setMax(total);
            java.util.concurrent.atomic.AtomicBoolean cancelled=new java.util.concurrent.atomic.AtomicBoolean(false);
            AlertDialog box=new AlertDialog.Builder(BrowserActivity.this).setTitle("VANTA Link").setView(meter)
                .setNegativeButton(android.R.string.cancel,(d,n)->cancelled.set(true)).setCancelable(false).show();
            new Thread(()->{
                boolean ok=false;
                java.io.File staging=null;
                try{
                if(!upload)staging=java.io.File.createTempFile("vanta-",".part",getCacheDir());
                try(java.io.InputStream in=upload?getContentResolver().openInputStream(uri):null;
                    java.io.OutputStream out=upload?null:new java.io.FileOutputStream(staging)){
                    byte[] buf=new byte[1048576];
                    for(int pos=0;pos<total;pos+=buf.length){
                        if(cancelled.get()||!id.equals(client)||isDestroyed())throw new java.io.IOException();
                        int count=Math.min(buf.length,total-pos);
                        JSONObject req=new JSONObject().put("client",id).put("op",upload?"send":"take").put("kind","part").put("seq",seq);
                        if(upload){
                            int read=0;
                            while(read<count){
                                int n=in.read(buf,read,count-read);
                                if(n<=0)throw new java.io.IOException();
                                read+=n;
                            }
                            req.put("title",title).put("data",total+":"+pos+":"+android.util.Base64.encodeToString(buf,0,count,android.util.Base64.NO_WRAP));
                        }else req.put("data",String.valueOf(pos));
                        JSONObject reply=PulseTransport.exchange(Uri.parse(link),req,p->{});
                        if(upload){
                            if(!(pos+count==total?"sent":"continue").equals(reply.optString("state")))throw new java.io.IOException();
                        }else{
                            JSONObject part=reply.getJSONObject("payload");
                            if(part.getLong("seq")!=seq || part.getInt("offset")!=pos || part.getInt("size")!=total || !"part".equals(part.getString("kind")))throw new java.io.IOException();
                            byte[] bytes=android.util.Base64.decode(part.getString("data"),android.util.Base64.NO_WRAP);
                            if(bytes.length!=count)throw new java.io.IOException();
                            out.write(bytes);
                        }
                        int done=pos+count;
                        runOnUiThread(()->meter.setProgress(done));
                    }
                    if(out!=null)out.flush();
                }
                if(cancelled.get()||!id.equals(client)||isDestroyed())throw new java.io.IOException();
                if(!upload)try(java.io.InputStream saved=new java.io.FileInputStream(staging);
                    java.io.OutputStream target=getContentResolver().openOutputStream(uri,"wt")){
                    byte[] copy=new byte[65536];int length;
                    while((length=saved.read(copy))!=-1)target.write(copy,0,length);
                }
                ok=true;
                }catch(Exception e){ok=false;}finally{if(staging!=null)staging.delete();}
                boolean sent=ok;
                runOnUiThread(()->{
                    if(isDestroyed())return;
                    box.dismiss();
                    if(!id.equals(client))return;
                    busy=false;
                    if(sent){
                        if(!upload)offer=null;
                        record(upload?"↑":"↓","file");
                        state=upload?"sent":"paired";
                    }
                    if(!sent)flash(tr("Transfer interrupted. Check the destination file.","Передача прервана. Проверьте файл назначения."));
                    if(!active.secret)show();
                });
            }).start();
        }
        boolean largeUpload(Uri uri){
            if(uri==null||!"content".equals(uri.getScheme()))return false;
            try(android.database.Cursor c=getContentResolver().query(uri,new String[]{"_display_name","_size"},null,null,null)){
                if(c!=null&&c.moveToFirst()&&!c.isNull(1)&&c.getLong(1)>8388608){
                    long n=c.getLong(1);
                    if(n>104857600){flash(tr("100 MiB maximum","Максимум 100 МиБ"));return true;}
                    String name=c.isNull(0)?"Vanta.bin":c.getString(0);
                    streamFile(uri,name.substring(0,Math.min(96,name.length())),(int)n,true);
                    return true;
                }
            }catch(Exception ignored){}
            return false;
        }
        void upload(Intent intent){
            ArrayList<Uri> uris=new ArrayList<>();
            ClipData clip=intent.getClipData();
            if(clip!=null)for(int n=0;n<clip.getItemCount();n++)uris.add(clip.getItemAt(n).getUri());
            else if(intent.getData()!=null)uris.add(intent.getData());
            if(uris.size()==1 && largeUpload(uris.get(0)))return;
            if(uris.size()<1||uris.size()>6){flash(tr("Choose 1–6 files","Выберите 1–6 файлов"));return;}
            String id=client;
            new Thread(()->{
                try{
                    int remaining=8388608;JSONArray batch=new JSONArray();
                    for(Uri uri:uris){
                        if(uri==null||!"content".equals(uri.getScheme()))throw new java.io.IOException();
                        try(java.io.InputStream stream=getContentResolver().openInputStream(uri);
                            java.io.ByteArrayOutputStream data=new java.io.ByteArrayOutputStream()){
                            byte[] buf=new byte[32768];int n;
                            while((n=stream.read(buf))!=-1){remaining-=n;if(remaining<0)throw new java.io.IOException();data.write(buf,0,n);}
                            String title="Vanta.bin";
                            try(android.database.Cursor c=getContentResolver().query(uri,new String[]{"_display_name"},null,null,null)){
                                if(c!=null&&c.moveToFirst()&&!c.isNull(0))title=c.getString(0);
                            }
                            batch.put(new JSONObject().put("title",title.substring(0,Math.min(96,title.length()))).put("data",android.util.Base64.encodeToString(data.toByteArray(),android.util.Base64.NO_WRAP)));
                        }
                    }
                    String body=batch.length()==1?batch.getJSONObject(0).getString("data"):batch.toString();
                    String name=batch.length()==1?batch.getJSONObject(0).getString("title"):"Files";
                    runOnUiThread(()->{if(id.equals(client)&&!active.secret)send(batch.length()==1?"file":"files",name,body);});
                }catch(Exception e){runOnUiThread(()->flash(tr("Cannot read files or over 8 MiB","Файлы недоступны или больше 8 МиБ")));}
            }).start();
        }
        void accept(JSONObject p,boolean later)throws Exception{
            String data=p.getString("data");
            switch(p.getString("kind")){
                case "text":
                    if(data.startsWith(Clip40.HEADER)){
                        reviewClip40(Clip40.decode(data),false);break;
                    }
                    if(data.startsWith(Workspace33.HEADER)){
                        reviewProject(data,tr("Incoming project","Входящий проект"),-1,false);break;
                    }
                    int[] look=Relay.appearance(data);
                    if(look!=null){
                        showMenu(new AlertDialog.Builder(BrowserActivity.this).setTitle("Liquid Glass")
                            .setMessage(WALL_NAMES[look[0]]+"  ·  "+FINISHES[look[1]]+"\n\n"+tr("Applying this look stops wallpaper rotation.","При применении смена обоев остановится."))
                            .setNegativeButton(android.R.string.cancel,null)
                            .setPositiveButton(tr("Apply","Применить"),(d,n)->{
                                if(active.secret)return;
                                prefs.edit().putInt("continuum.sky",look[0]).putInt("glide.hours",0)
                                    .putInt("lumen.finish",look[1]).apply();
                                timer.removeCallbacks(wallClock);layout();feedback();
                            }));
                        break;
                    }
                    TextView text=new TextView(BrowserActivity.this);text.setTextIsSelectable(true);text.setText(data);
                    ScrollView scroll=new ScrollView(BrowserActivity.this);scroll.addView(text);
                    new AlertDialog.Builder(BrowserActivity.this).setTitle("VANTA Link").setView(scroll).setNeutralButton(tr("Copy","Копировать"),(d,i)->getSystemService(android.content.ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("VANTA",data))).setPositiveButton(android.R.string.ok,null).show();break;
                case "link":
                    if(later)enqueue(data,0,0);else openReceived(data);
                    break;
                case "resume":{
                    JSONObject j=new JSONObject(data);String url=j.getString("url");
                    double r=j.getDouble("ratio"),t=j.getDouble("seconds");
                    if(!Relay.entry(url,-1,0)||!Relay.position(r,t))throw new JSONException("Invalid address");
                    if(later)enqueue(url,r,t);
                    else{remember(url);resume(url,r,t);}
                    break;
                }
                case "trail":
                case "group":{
                    boolean trail="trail".equals(p.getString("kind"));
                    if(!(p.opt("data") instanceof String) || !Relay.fits(data))throw new JSONException("Invalid size");
                    JSONArray links=new JSONArray(data);
                    if(links.length()<1 || links.length()>50)throw new java.io.IOException();
                    String label=p.optString("title","");
                    if(label.isEmpty())label=tr("Tab group","Группа вкладок");
                    ArrayList<Tab> incoming=new ArrayList<>();
                    ArrayList<String> review=new ArrayList<>();
                    for(int i=0;i<links.length();i++){
                        Object node=links.get(i), parent=-1;
                        if(trail){
                            if(!(node instanceof JSONObject entry) || entry.length()!=2)throw new JSONException("Invalid entry");
                            parent=entry.get("parent");node=entry.get("url");
                        }
                        if(!(node instanceof String url) || !Relay.entry(url,parent,i) || !allowed(url))throw new JSONException("Invalid link");
                        Tab tab=new Tab();tab.group=label;tab.url=url;tab.title=Uri.parse(url).getHost();
                        if((int)parent>=0)tab.parent=incoming.get((int)parent);
                        incoming.add(tab);review.add((tab.parent==null?"":"↳  ")+url);
                    }
                    String id=client;
                    new AlertDialog.Builder(BrowserActivity.this).setTitle(label).setMessage(TextUtils.join("\n",review))
                        .setNegativeButton(android.R.string.cancel,null)
                        .setPositiveButton(tr("Add tabs","Добавить вкладки"),(d,n)->{
                            if(active.secret || !client.equals(id))return;
                            tabs.addAll(incoming);for(Tab tab:incoming)remember(tab.url);
                            if(trail)switchTo(incoming.get(0));else{save();display();}
                        }).show();
                    break;
                }
                case "marks":
                    JSONArray list=new JSONArray(data);
                    for(int i=0;i<Math.min(500,list.length());i++){
                        String url=list.optString(i);
                        if(allowed(url) && !marks.contains(url))marks.add(url);
                    }
                    prefs.edit().putString("marks",new JSONArray(marks).toString()).apply();display();break;
                case "file":
                    byte[] bytes=android.util.Base64.decode(data,android.util.Base64.NO_WRAP);
                    if(bytes.length>8388608)throw new java.io.IOException();
                    String name=p.optString("title","Vanta.bin").replaceAll("[^\\p{L}\\p{N}._ -]","_");
                    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE,name),16);
                    pending=bytes;break;
            }
        }
        byte[] pending;
        void poll(){request("poll","","","");}
        void send(String kind,String title,String data){request("send",kind,title.substring(0,Math.min(title.length(),96)),data);}
        void request(String op,String kind,String title,String data){
            request(op,kind,title,data,false);
        }
        void request(String op,String kind,String title,String data,boolean automatic){
            request(op,kind,title,data,automatic,false);
        }
        void request(String op,String kind,String title,String data,boolean automatic,boolean later){
            if(busy||active.secret || isDestroyed() || automatic&&!watching())return;
            if(!automatic)busy=true;
            int ticket=++refreshTicket;
            AlertDialog source=dialog;
            JSONArray listed="poll".equals(op)?listing():null;
            String id=client,link=code;
            long seq="withdraw42".equals(op)?withdrawSeq:offer==null?0:offer.optLong("seq");
            String expected=offer==null?"":offer.optString("kind");
            ProgressBar meter=new ProgressBar(BrowserActivity.this,null,android.R.attr.progressBarStyleHorizontal);
            meter.setMax(100);
            boolean file="files".equals(kind)||"file".equals(kind)||("take".equals(op)&&offer!=null&&"file".equals(offer.optString("kind")));
            AlertDialog progressDialog=file?new AlertDialog.Builder(BrowserActivity.this).setTitle("VANTA Link").setView(meter).create():null;
            if(file)progressDialog.show();
            new Thread(()->{
                JSONObject response;
                try{
                    String recognition=prefs.getString("connect.id",null);
                    if(recognition==null){recognition=java.util.UUID.randomUUID().toString();prefs.edit().putString("connect.id",recognition).apply();}
                    JSONObject body=new JSONObject().put("recognition",recognition).put("op",op).put("client",id).put("name","VANTA · Android")
                        .put("kind",kind).put("title",title).put("data",data).put("seq",seq);
                    if(listed!=null)body.put("tabs",listed);
                    response=PulseTransport.exchange(Uri.parse(link),body,percent->{
                        if(file)timer.post(()->{if(id.equals(client)&&progressDialog.isShowing())meter.setProgress(percent);});
                    });
                }catch(Exception e){response=new JSONObject();}
                JSONObject result=response;
                runOnUiThread(()->{
                    if(!isDestroyed()&&file&&progressDialog.isShowing())progressDialog.dismiss();
                    if(!client.equals(id) || isDestroyed())return;
                    if(automatic && (ticket!=refreshTicket || source!=dialog || !watching()))return;
                    if(!automatic)busy=false;
                    if(active.secret || !visible)return;
                    String nextState=result.optString("state","error");
                    String nextPeer=Relay.peer(nextState,result.optString("peer"));
                    boolean peerChanged="poll".equals(op)&&!peer.equals(nextPeer);
                    if("poll".equals(op)||"pending".equals(nextState)||"error".equals(nextState))peer=nextPeer;
                    JSONObject nextOffer=result.optJSONObject("offer");
                    ArrayList<String> fresh=offeredTabs(result);
                    String last42=Prisma42.receipt(result.optJSONObject("receipt42"),ru);
                    boolean can42=result.optBoolean("prisma42",false);
                    long nextWithdraw=Prisma42.withdrawal(result);
                    boolean changed=withdrawSeq!=nextWithdraw || can42!=canQueue42 || !last42.equals(receipt42) || peerChanged || !nextState.equals(state) || !live.equals(fresh)
                        || (nextOffer==null?0:nextOffer.optLong("seq"))!=seq;
                    receipt42=last42;canQueue42=can42;withdrawSeq=nextWithdraw;
                    live.clear();live.addAll(fresh);
                    if(automatic && !changed){schedule();return;}
                    if("sent".equals(result.optString("state")))record("↑",kind);
                    if(result.has("payload")&&offer!=null)record("↓",offer.optString("kind"));
                    state=nextState;offer=nextOffer;
                    if(!paired())sharing=false;
                    if(op.equals("take") && result.has("payload")){
                        try{
                            JSONObject payload=result.getJSONObject("payload");
                            if(seq<=0 || seq!=payload.optLong("seq") || !expected.equals(payload.optString("kind")))throw new JSONException("Stale offer");
                            accept(payload,later);
                        }catch(Exception e){flash(tr("Transfer failed","Ошибка передачи"));}
                    }else show();
                });
            }).start();
        }
    }
}
