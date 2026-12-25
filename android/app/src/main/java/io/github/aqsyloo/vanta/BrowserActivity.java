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
        boolean failed, loading, secret, pinned;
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
    private LinearLayout root, strip;
    private FrameLayout content;
    private EditText address;
    private ImageButton back, next, refresh, star;
    private ProgressBar progress;
    private HorizontalScrollView rail;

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
        surface.setStroke(dp(1),0x51ffffff);
        return surface;
    }
    private void tintLens(GradientDrawable surface,int tint,int alpha){
        int r=Color.red(tint)/12,g=Color.green(tint)/12,b=Color.blue(tint)/12;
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
        if(wide!=(c.screenWidthDp>=600)) layout();
    }
    private void layout() {clearMini();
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
        LinearLayout top=row(false);
        top.addView(button(R.drawable.mark,tr("Home","Главная"),this::home));
        rail=new HorizontalScrollView(this);
        rail.setHorizontalScrollBarEnabled(false);
        strip=row(false);
        rail.addView(strip,WRAP,FILL);
        top.addView(rail,flex());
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
        top.addView(counter,left?0:top.getChildCount(),new LinearLayout.LayoutParams(dp(48),dp(48)));
        ImageButton plus=button(R.drawable.add,tr("New tab","Новая вкладка"),this::open);
        plus.setColorFilter(MINT);
        top.addView(plus);
        top.setOnClickListener(v->compact(false));
        if(wide)root.addView(top,FILL,dp(52));
        else { top.removeView(counter);top.removeView(plus); }

        LinearLayout bar=row(false), nav=row(false), field=row(false);
        addressBar=bar;tools=nav;chromeHidden=false;scrollTravel=0;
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
        GradientDrawable glass=addressGlass=lens(26,MINT,218);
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
            Tab adjacent;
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
                    chip.setBackground(pill(0xf21b202a,18));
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
                if(android.animation.ValueAnimator.areAnimatorsEnabled()){
                    hint.setTranslationX(-Math.copySign(Math.max(0,dp(108)-Math.abs(dx)),dx));
                    hint.setAlpha(Math.min(1,Math.abs(dx)/dp(60)));
                }
            }
            public boolean onTouch(View view,MotionEvent event){
                if(event.getActionMasked()==MotionEvent.ACTION_DOWN){
                    startX=event.getRawX();startY=event.getRawY();listening=!address.hasFocus();neighbors=null;
                    if(listening)return true;
                }
                if(!listening)return false;
                if(event.getActionMasked()==MotionEvent.ACTION_CANCEL || event.getActionMasked()==MotionEvent.ACTION_POINTER_DOWN){
                    hideHint();listening=false;neighbors=null;return true;
                }
                if(event.getActionMasked()==MotionEvent.ACTION_MOVE){
                    float dx=event.getRawX()-startX;
                    if(Math.abs(dx)>Math.max(dp(15),1.5f*Math.abs(event.getRawY()-startY)))previewNeighbor(dx);
                    else hideHint();
                }
                if(event.getActionMasked()==MotionEvent.ACTION_CANCEL||event.getActionMasked()==MotionEvent.ACTION_UP)hideHint();
                if(listening && event.getActionMasked()==MotionEvent.ACTION_UP){
                    listening=false;neighbors=null;
                    float dx=event.getRawX()-startX; if(startY-event.getRawY()>Math.max(dp(44),Math.abs(dx)*1.3f)){unfocus();overview();return true;}
                    if(Math.abs(dx)>Math.max(dp(54),1.5f*Math.abs(event.getRawY()-startY))){
                        unfocus();switchBy(dx<0?1:-1);return true;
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
        setContentView(root);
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
    private final android.util.LruCache<Tab,Bitmap> previews=new android.util.LruCache<Tab,Bitmap>(12*1024){
        @Override protected int sizeOf(Tab tab,Bitmap bitmap){
            return (bitmap.getAllocationByteCount()+1023)/1024;
        }
    };
    private void capture(Tab tab){
        WebView web=tab.page;
        if(tab.secret || tab.failed || web==null || !web.isShown() || web.getWidth()<1 || web.getHeight()<1)return;
        long now=SystemClock.elapsedRealtime();
        if(now-tab.lastPreview<400&&previews.get(tab)!=null)return;
        float scale=Math.min(1f,(eco()?288f:wide?600f:416f)/web.getWidth());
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
    private LinearLayout addressBar,tools;
    private Dialog overviewWindow;
    private volatile String[] extraHosts=new String[0];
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
        Display display=getDisplay();
        if(display!=null){
            for(float speed:display.getSupportedRefreshRates())
                if(speed<=(eco()?60.1f:120.1f))fps=Math.max(fps,speed);
        }
        params.preferredRefreshRate=fps;
        getWindow().setAttributes(params);
    }
    private boolean chromeHidden;
    private int scrollTravel;
    private void compact(boolean hide){
        if(addressBar==null || (hide && address.hasFocus()) || chromeHidden==hide)return;
        chromeHidden=hide;
        for(View part:wide?new View[]{addressBar}:new View[]{tools}){
            part.animate().cancel();
            part.setVisibility(View.VISIBLE);
            boolean upper=part==addressBar && prefs.getBoolean("addressTop",wide);
            part.animate().alpha(hide?0f:1f).translationY(hide?dp(upper?-10:14):0)
                .setInterpolator(new android.view.animation.PathInterpolator(.22f,.82f,.3f,1f))
                .setDuration(eco()?0:(hide?165:225)).withEndAction(()->{
                    if(hide&&chromeHidden)part.setVisibility(View.GONE);
                }).start();
        }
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
    private void trimPages(boolean force){
        if(force)previews.evictAll();
        long threshold=eco()?60000:300000;
        for(Tab tab:tabs){
            WebView web=tab.page;
            if(web==null || active==tab || tab.secret || tab.pinned || tab.loading || tab.failed)continue;
            if(!force && SystemClock.elapsedRealtime()-tab.idleSince<threshold)continue;
            String before=tab.url;
            web.evaluateJavascript("document.querySelector('input:not([type=hidden]),textarea,[contenteditable=true],iframe,video,audio')===null",value->{
                if("true".equals(value) && tab.page==web && tab!=active && !tab.pinned && !tab.loading && before.equals(tab.url)){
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
        isStopped=true;if(vault!=null)vault.lock();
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
        if(!eco()&&android.animation.ValueAnimator.areAnimatorsEnabled()){
            pane.setAlpha(.45f);pane.setTranslationY(dp(12));
            pane.animate().alpha(1).translationY(0).setDuration(190)
                .setInterpolator(new android.view.animation.PathInterpolator(.22f,.8f,.28f,1)).start();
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
    private void updateGlass(){
        int accent=active.accent;
        int opacity=prefs.getBoolean("oled",false)?255:255-prefs.getInt("glass",44);
        tintLens(addressGlass,accent,opacity);
        addressGlass.setStroke(dp(1),address.hasFocus()?MINT:0x51ffffff);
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
                    SeekBar slider=new SeekBar(this);slider.setMax(95);slider.setProgress(prefs.getInt("glass",44));
                    new AlertDialog.Builder(this).setTitle(items[0]).setView(slider).setPositiveButton(android.R.string.ok,(d,n)->{
                        prefs.edit().putInt("glass",slider.getProgress()).apply();updateGlass();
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
    private void clearMini(){
        if(mini==null)return;
        LinearLayout parent=(LinearLayout)mini.getParent();
        parent.removeView(mini);content.removeView(parent);
        mini.stopLoading();mini.destroy();mini=null;
    }
    private void preview(String url){
        if(!allowed(url)||active.secret)return;
        clearMini();
        LinearLayout box=row(true);box.setBackground(pill(PANEL,24));box.setClipToOutline(true);box.setElevation(dp(14));
        LinearLayout header=row(false);
        TextView handle=text("≡   "+Uri.parse(url).getHost(),14,MINT);
        handle.setOnTouchListener(new View.OnTouchListener(){
            float dx,dy;
            public boolean onTouch(View v,MotionEvent e){
                if(e.getActionMasked()==MotionEvent.ACTION_DOWN){dx=box.getX()-e.getRawX();dy=box.getY()-e.getRawY();}
                if(e.getActionMasked()==MotionEvent.ACTION_MOVE){
                    box.setX(Math.max(0,Math.min(content.getWidth()-box.getWidth(),dx+e.getRawX())));
                    box.setY(Math.max(0,Math.min(content.getHeight()-box.getHeight(),dy+e.getRawY())));
                }
                return true;
            }
        });
        header.addView(handle,flex());
        TextView expand=text("↗",20,WHITE),close=text("×",24,WHITE);
        expand.setOnClickListener(v->{String target=mini.getUrl();clearMini();open();visit(target);});
        close.setOnClickListener(v->clearMini());
        header.addView(expand,dp(46),FILL);header.addView(close,dp(46),FILL);
        box.addView(header,FILL,dp(46));
        mini=new WebView(this);
        if(profiles)WebViewCompat.setProfile(mini,"eclipse-preview");
        mini.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        mini.getSettings().setAllowFileAccess(false);mini.getSettings().setAllowContentAccess(false);
        mini.setWebViewClient(new WebViewClient(){
            @Override public boolean onRenderProcessGone(WebView view,android.webkit.RenderProcessGoneDetail detail){
                if(view==mini){mini=null;content.removeView(box);}
                box.removeView(view);view.destroy();return true;
            }
            public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return !allowed(r.getUrl().toString());}
            public void onPageStarted(WebView w,String target,Bitmap b){handle.setText("≡   "+Uri.parse(target).getHost());}
            public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
                String h=r.getUrl().getHost();
                if(shield && h!=null && !r.isForMainFrame())for(String d:blocked)if(h.equals(d)||h.endsWith("."+d))return intercept(active);
                return null;
            }
        });
        box.addView(mini,FILL,FILL);
        content.addView(box,new FrameLayout.LayoutParams(Math.min(dp(370),content.getWidth()*4/5),content.getHeight()*3/5,Gravity.TOP|Gravity.END));
        mini.loadUrl(url);box.setAlpha(0f);box.setScaleX(.91f);box.setScaleY(.91f);box.animate().alpha(1).scaleX(1).scaleY(1).setDuration(235).start();
    }
    private void restartIsland(){timer.removeCallbacks(poll);timer.post(poll);}
    private final Runnable poll=new Runnable(){
        public void run(){
            if(isStopped||isDestroyed()||active==null)return;
            timer.postDelayed(this,gameEnd!=0||lastDownload!=0?900:2600);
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
                tab.page.evaluateJavascript("(()=>{const e=document.querySelector('audio,video');return !e||e.ended||(e.paused&&!e.currentTime)?0:e.paused?1:2})()",v->{
                    if(active!=tab||gameEnd!=0||lastDownload!=0)return;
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
            tr("Favorites on Home","Избранное на главной"),tr("Biometric lock for private tabs","Биометрия для приватных вкладок"),tr("Address bar at the top","Адресная строка сверху"),tr("Tabs on the left","Вкладки слева"),tr("Downloads instead of bookmarks","Загрузки вместо закладок"),tr("Recently visited on Home","Недавние сайты на главной")};
        String[] keys={"eco","touch","tiles","bio","addressTop","leftTabs","quickDownload","recent23"};
        boolean[] checked={eco(),prefs.getBoolean("touch",true),prefs.getBoolean("tiles",true),prefs.getBoolean("bio",false),prefs.getBoolean("addressTop",wide),prefs.getBoolean("leftTabs",false),prefs.getBoolean("quickDownload",false),prefs.getBoolean("recent23",false)};
        new AlertDialog.Builder(this).setTitle(tr("Settings and tools","Настройки и инструменты"))
            .setMultiChoiceItems(labels,checked,(d,i,on)->{
                if(i==3){
                    d.dismiss();
                    authenticate(()->{prefs.edit().putBoolean("bio",on).apply();preferences();});
                }else{prefs.edit().putBoolean(keys[i],on).apply();rate();feedback();if(i>=4)layout();else display();}
            }).setNegativeButton(tr("Toolbar","Панель"),(d,n)->configureDock()).setPositiveButton(android.R.string.ok,null).setNeutralButton(tr("Blocked hosts","Список доменов"),(d,i)->domains()).show();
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
            TextView pulse=text("RELAY",9,MINT);pulse.setLetterSpacing(.26f);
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
        sheet.setBackground(new GradientDrawable(GradientDrawable.Orientation.TL_BR,new int[]{0xf52c3342,0xf30c0e14,0xf31c1c2b}));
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
        MirageCards cards=new MirageCards(stage,content,grid,motion);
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
        grid.setNumColumns(Math.max(2,Math.min(5,getResources().getConfiguration().screenWidthDp/206)));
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
    private void tabsView() {
        strip.removeAllViews();
        ArrayList<Tab> visible=visibleTabs();
        updateCount(visible.size());
        if(!wide){
            for(Tab tab:tabs)tab.caption=null;
            address.setContentDescription(active.pinned ? "◆ "+tr("Pinned","Закреплено") : null);
            return;
        }
        for(Tab tab:visible) {
            LinearLayout chip=row(false);
            tab.caption=text(caption(tab),14,tab==active?WHITE:FAINT);
            tab.caption.setGravity(Gravity.CENTER_VERTICAL);
            tab.caption.setPadding(dp(12),0,0,0);
            tab.caption.setOnClickListener(v->switchTo(tab));
            tab.caption.setOnLongClickListener(v->{
                feedback();
                return v.startDragAndDrop(ClipData.newPlainText("VANTA","tab"),new View.DragShadowBuilder(v),tab,0);
            });
            chip.setOnDragListener((v,e)->{
                if(!(e.getLocalState() instanceof Tab from) || from.secret!=tab.secret || from.pinned!=tab.pinned)return false;
                switch(e.getAction()){
                    case DragEvent.ACTION_DRAG_ENTERED:v.setAlpha(.48f);break;
                    case DragEvent.ACTION_DRAG_EXITED:case DragEvent.ACTION_DRAG_ENDED:v.setAlpha(1);break;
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
            chip.addView(tab.caption,dp(wide?154:112),FILL);
            chip.addView(button(R.drawable.close,tr("Close tab","Закрыть вкладку"),()->close(tab)));
            LinearLayout wrap=row(true);
            chip.setBackground(tab==active?lens(22,tab.accent,215):pill(INK,22));
            wrap.addView(chip,WRAP,dp(46));
            View indicator=new View(this);
            indicator.setBackgroundColor(tab==active?MINT:INK);
            wrap.addView(indicator,dp(wide?169:125),dp(2));
            strip.addView(wrap,WRAP,FILL);
        }
        rail.post(()->{
            int i=visible.indexOf(active);
            View chip=strip.getChildAt(i);
            if(chip!=null) rail.smoothScrollTo(chip.getLeft()+(chip.getWidth()-rail.getWidth())/2,0);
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
        unfocus();
        if(active!=null && active!=tab){
            if(active.page!=null){if(overviewWindow==null)capture(active);active.page.onPause();}
            if(active.secret&&!tab.secret)active.draft=null;
            active.idleSince=SystemClock.elapsedRealtime();
            feedback();
        }
        active=tab;scrollTravel=0;save();
        if(active.page!=null&&!isStopped) active.page.onResume();
        // Do not dim and rescale an entire WebView on every tap.
        content.animate().cancel();
        content.setTranslationX(0);content.setTranslationY(0);
        content.setScaleX(1);content.setScaleY(1);
        display();
    }
    private void dispose(Tab tab) {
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
    private void display() {clearMini();updateIndicator();updateGlass();island.setVisibility(View.GONE);
        compact(false);
        if(active.secret)getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
        address.setImportantForAutofill(active.secret?View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS:View.IMPORTANT_FOR_AUTOFILL_AUTO);
        address.setImeOptions(EditorInfo.IME_ACTION_GO|EditorInfo.IME_FLAG_NO_EXTRACT_UI|(active.secret?EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING:0));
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
            home.setPadding(dp(18),dp(22),dp(18),dp(32));
            content.addView(new Sky(),FILL,FILL);
            ImageView mark=new ImageView(this);
            mark.setImageResource(R.drawable.mark);
            LinearLayout brand=row(false);
            brand.setGravity(Gravity.START|Gravity.CENTER_VERTICAL);
            brand.addView(mark,dp(32),dp(32));
            TextView word=text("  VANTA",20,WHITE);
            word.setTypeface(Typeface.DEFAULT_BOLD);
            word.setLetterSpacing(.18f);
            brand.addView(word,flex());
            if(!active.secret){
                homeUpdate=text(tr("↑ Update","↑ Обновить"),14,MINT);
                homeUpdate.setPadding(dp(16),0,dp(16),0);homeUpdate.setBackground(lens(24,MINT,225));
                homeUpdate.setOnClickListener(v->openUpdate());
                homeUpdate.setVisibility(hasUpdate()?View.VISIBLE:View.GONE);
                brand.addView(homeUpdate,WRAP,dp(44));
            }
            home.addView(brand,wide?dp(550):FILL,dp(56));
            TextView subtitle=text(active.failed?tr("Page unavailable","Страница недоступна"):(active.secret?tr("PRIVATE","ПРИВАТНАЯ") :"RELAY"),12,MINT);
            if(!active.failed)subtitle.setLetterSpacing(.34f);
            if(active.failed || active.secret)home.addView(subtitle,WRAP,dp(28));
            if(!active.failed && !active.secret && prefs.getBoolean("tiles",true))shortcuts(home);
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
            tr("Copy without tracking tags","Скопировать без меток")};
        showMenu(new AlertDialog.Builder(this).setTitle(tr("Address","Адрес"))
            .setItems(java.util.Arrays.copyOf(actions,allowed(link)?3:1),(d,index)->{
                if(active.secret)return;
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
            if(tab!=active || !web.isShown())return;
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
                    if(active==tab)content.post(()->{if(active==tab && tab.failed)display();});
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
                return r.isForMainFrame() && !allowed(r.getUrl().toString());
            }
            @Override public void onPageStarted(WebView w,String url,Bitmap favicon) {
                if(w!=tab.page || !allowed(url)) return;
                tab.except=!tab.secret&&prefs.getBoolean("except:"+EclipseVault.site(url),false);previews.remove(tab);
                tab.url=url;
                tab.failed=false;
                tab.loading=true;
                tab.title="";
                if(tab.caption!=null)tab.caption.setText(caption(tab));
                if(active==tab) sync();
            }
            @Override public void onPageFinished(WebView w,String url) {
                if(w!=tab.page) return;
                tab.loading=false;record(tab,url);
                if(!tab.resumeUrl.isEmpty()){
                    boolean matches=tab.resumeUrl.equals(url)&&url.equals(w.getUrl())&&!tab.secret;
                    tab.resumeUrl="";
                    if(matches)w.evaluateJavascript("(()=>{scrollTo(0,Math.max(0,document.documentElement.scrollHeight-innerHeight)*"+tab.resumeRatio+");const v=document.querySelector('video');if(v&&"+tab.resumeTime+">0)v.currentTime="+tab.resumeTime+"})()",null);
                }
                if(!tab.secret&&!tab.except&&prefs.getBoolean("cookies",false))w.evaluateJavascript("(()=>{const e=document.querySelector('#onetrust-reject-all-handler,#CybotCookiebotDialogBodyButtonDecline,#didomi-notice-disagree-button');if(e?.tagName==='BUTTON'&&e.offsetWidth&&e.offsetHeight&&!e.disabled&&!e.form)e.click()})()",null);
                w.evaluateJavascript("document.querySelector('meta[name=theme-color]')?.content",raw->{
                    if(tab.page!=w||!url.equals(w.getUrl()))return;
                    tab.accent=raw!=null&&raw.matches(".#[a-fA-F0-9]{6}.")?Color.parseColor(raw.substring(1,8)):MINT;
                    if(active==tab)updateGlass();
                });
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
                if(active==tab && w==tab.page) progress.setProgress(value);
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
        if(active!=null && active.page!=null) active.page.onPause();
        connect.onVisibility(false);
        timer.removeCallbacks(poll);timer.removeCallbacks(cleanup);save();super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();isStopped=false;connect.onVisibility(true);rate();restartIsland();checkUpdate(false);timer.removeCallbacks(cleanup);timer.postDelayed(cleanup,30000);
        if(active!=null && active.page!=null) active.page.onResume();
        for(Sky sky:skyViews)sky.invalidate();
    }
    @Override protected void onDestroy() { if(movie!=null)movie.dismiss();artwork.shutdownNow();clearMini();timer.removeCallbacks(poll);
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
        showMenu(new AlertDialog.Builder(this).setTitle("Relay  ·  "+buildTag).setView(body)
            .setPositiveButton(hasUpdate()?tr("Update","Обновить"):tr("Check now","Проверить"),(d,n)->{
                if(hasUpdate())openUpdate();else if(checkingUpdate)flash(tr("Checking GitHub…","Проверяем GitHub…"));else checkUpdate(true);
            }).setNegativeButton(tr("Done","Готово"),null));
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
                    b.setNeutralButton(tr("Clear","Очистить"),(dlg,n)->{history.clear();prefs.edit().remove("history").apply();}).show();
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
    private void downloads(){
        if(active.secret){flash(tr("Unavailable in private tabs","Недоступно в приватных вкладках"));return;}
        LinearLayout rows=row(true);
        ScrollView scroll=new ScrollView(this);scroll.addView(rows);
        AlertDialog dialog=showMenu(new AlertDialog.Builder(this).setTitle(tr("Downloads","Загрузки")).setView(scroll)
            .setPositiveButton(tr("All files","Все файлы"),(d,n)->systemDownloads())
            .setNegativeButton(android.R.string.cancel,null));
        DownloadManager dm=getSystemService(DownloadManager.class);
        Runnable refreshList=new Runnable(){
            final java.util.HashMap<Long,Long> previous=new java.util.HashMap<>();
            long at;
            public void run(){
                if(!dialog.isShowing() || isFinishing() || isDestroyed() || active.secret)return;
                if(isStopped || !dialog.getWindow().getDecorView().hasWindowFocus() && at!=0){timer.postDelayed(this,1500);return;}
                java.util.concurrent.CompletableFuture.supplyAsync(()->{
                    ArrayList<String[]> list=new ArrayList<>();
                    try(android.database.Cursor c=dm.query(new DownloadManager.Query())){
                        while(list.size()<40 && c.moveToNext()){
                            String title=c.getString(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TITLE));
                            long id=c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_ID));
                            long total=c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
                            long read=c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
                            int state=c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                            list.add(new String[]{String.valueOf(id),title,String.valueOf(state),String.valueOf(total<=0?0:100*read/total),String.valueOf(Math.max(0,read)),String.valueOf(total)});
                        }
                    }catch(Exception ignored){}
                    return list;
                }).thenAccept(list->timer.post(()->{
                    if(!dialog.isShowing() || active.secret || isDestroyed())return;
                    long now=SystemClock.elapsedRealtime();
                    rows.removeAllViews();
                    if(list.isEmpty())rows.addView(text(tr("No downloads yet","Нет загрузок"),15,FAINT),FILL,dp(54));
                    boolean running=false;
                    for(String[] job:list){
                        long id=Long.parseLong(job[0]);int state=Integer.parseInt(job[2]);
                        boolean busy=state<DownloadManager.STATUS_SUCCESSFUL;
                        running|=busy;
                        String status=switch(state){
                            case DownloadManager.STATUS_PENDING->tr("Queued","Очередь");
                            case DownloadManager.STATUS_PAUSED->tr("Waiting","Пауза");
                            case DownloadManager.STATUS_RUNNING->Long.parseLong(job[5])>0?job[3]+"%":"…";
                            case DownloadManager.STATUS_SUCCESSFUL->tr("Open ›","Открыть ›");
                            default->tr("Failed","Ошибка");
                        };
                        LinearLayout line=row(false);
                        line.setPadding(dp(18),0,dp(14),0);
                        LinearLayout file=row(true);
                        TextView heading=text(job[1],14,WHITE);
                        heading.setGravity(Gravity.START|Gravity.CENTER_VERTICAL);
                        heading.setSingleLine(true);heading.setEllipsize(android.text.TextUtils.TruncateAt.MIDDLE);
                        file.addView(heading,FILL,dp(25));
                        long bytes=Long.parseLong(job[4]),length=Long.parseLong(job[5]);
                        String sizes=fileSize(bytes);
                        if(busy && length>0)sizes+=" / "+fileSize(length);
                        Long before=previous.put(id,bytes);
                        if(busy && before!=null && bytes>before && now>at){
                            long speed=1000*(bytes-before)/(now-at);
                            if(speed>0){
                                sizes+="  ·  "+fileSize(speed)+tr("/s","/с");
                                if(length>bytes)sizes+="  ·  "+android.text.format.DateUtils.formatElapsedTime((length-bytes)/speed);
                            }
                        }
                        TextView detail=text(sizes,12,FAINT);
                        detail.setGravity(Gravity.START|Gravity.CENTER_VERTICAL);detail.setSingleLine(true);
                        file.addView(detail,FILL,dp(22));
                        line.addView(file,flex());
                        line.addView(text(status,13,MINT),dp(76),FILL);
                        if(state==DownloadManager.STATUS_SUCCESSFUL){
                            line.setBackground(softPress());
                            line.setOnClickListener(v->showMenu(new AlertDialog.Builder(BrowserActivity.this)
                                .setTitle(job[1]).setItems(new String[]{tr("Open","Открыть"),tr("Share","Поделиться")},
                                    (d,n)->fileAction(dm,id,n==1))));
                        }
                        if(busy)line.addView(button(R.drawable.close,tr("Cancel","Отмена"),()->{
                            new AlertDialog.Builder(BrowserActivity.this).setTitle(tr("Cancel download?","Отменить загрузку?"))
                                .setNegativeButton(android.R.string.cancel,null).setPositiveButton(android.R.string.ok,(d,n)->{
                                    java.util.concurrent.CompletableFuture.runAsync(()->{
                                    try(android.database.Cursor c=dm.query(new DownloadManager.Query().setFilterById(id))){
                                        if(c.moveToFirst() && c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS))<DownloadManager.STATUS_SUCCESSFUL)dm.remove(id);
                                    }catch(Exception ignored){}
                                    });
                                }).show();
                        }));
                        rows.addView(line,FILL,dp(64));
                        if(busy){
                            android.widget.ProgressBar progress=new android.widget.ProgressBar(BrowserActivity.this,null,android.R.attr.progressBarStyleHorizontal);
                            progress.setIndeterminate(length<=0);
                            progress.setProgress(Integer.parseInt(job[3]));
                            rows.addView(progress,FILL,dp(4));
                        }
                    }
                    at=now;
                    if(running)timer.postDelayed(this,eco()?2000:1100);
                }));
            }
        };
        dialog.setOnDismissListener(d->timer.removeCallbacks(refreshList));
        refreshList.run();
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
                letter.setBackground(pill(colors[i%4],15));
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
    private static final String[] WALL_NAMES={"Helix","Tidal Glass","Blue Hour","Copper Dunes","Opaline","Echo Chamber","Solaris","Viridian","Prism","Vesper Drive","Cloud Atlas","Silica","Bloom","Cinder","Highline","Frost Moon","Alloy","Orbitals","Lanterns","Cathedral","Aurora Borealis","Singularity","Earth at Night","Rain on Glass","Mercury Pool","Totality","Polar Night","Carina","Rose Titanium","Abyss","Iris","Jade Rings","Ember","Petal","Ion","Prismatic Sand","Afterglow","Inkfall","Chromatic Tide","Eventide","Ice Arches","Dawn Lake","Signal Rain","Rose Quartz","Halo Drift","Eclipse Bay","Ion Veil","Solar Loom","Black Pearl","Lunar Path"};
    private static final int[] WALL_ART={R.drawable.scene1,R.drawable.scene2,R.drawable.scene3,R.drawable.scene4,R.drawable.scene5,R.drawable.scene6,R.drawable.scene7,R.drawable.scene8,R.drawable.scene9,R.drawable.scene10,R.drawable.scene11,R.drawable.scene12,R.drawable.scene13,R.drawable.scene14,R.drawable.scene15,R.drawable.scene16,R.drawable.scene17,R.drawable.scene18,R.drawable.scene19,R.drawable.scene20,R.drawable.scene21,R.drawable.scene22,R.drawable.scene23,R.drawable.scene24,R.drawable.scene25,R.drawable.scene26,R.drawable.scene27,R.drawable.scene28,R.drawable.scene29,R.drawable.scene30,R.drawable.scene31,R.drawable.scene32,R.drawable.scene33,R.drawable.scene34,R.drawable.scene35,R.drawable.scene36,R.drawable.scene37,R.drawable.scene38,R.drawable.scene39,R.drawable.scene40,R.drawable.scene41,R.drawable.scene42,R.drawable.scene43,R.drawable.scene44,R.drawable.scene45,R.drawable.scene46,R.drawable.scene47,R.drawable.scene48,R.drawable.scene49,R.drawable.scene50};
    private static final int[] WALL_MINI={R.drawable.mini1,R.drawable.mini2,R.drawable.mini3,R.drawable.mini4,R.drawable.mini5,R.drawable.mini6,R.drawable.mini7,R.drawable.mini8,R.drawable.mini9,R.drawable.mini10,R.drawable.mini11,R.drawable.mini12,R.drawable.mini13,R.drawable.mini14,R.drawable.mini15,R.drawable.mini16,R.drawable.mini17,R.drawable.mini18,R.drawable.mini19,R.drawable.mini20,R.drawable.mini21,R.drawable.mini22,R.drawable.mini23,R.drawable.mini24,R.drawable.mini25,R.drawable.mini26,R.drawable.mini27,R.drawable.mini28,R.drawable.mini29,R.drawable.mini30,R.drawable.mini31,R.drawable.mini32,R.drawable.mini33,R.drawable.mini34,R.drawable.mini35,R.drawable.mini36,R.drawable.mini37,R.drawable.mini38,R.drawable.mini39,R.drawable.mini40,R.drawable.mini41,R.drawable.mini42,R.drawable.mini43,R.drawable.mini44,R.drawable.mini45,R.drawable.mini46,R.drawable.mini47,R.drawable.mini48,R.drawable.mini49,R.drawable.mini50};
    private void wallpaperGallery(String title){
        final int selected=prefs.getInt("continuum.sky",2);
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
            .setNegativeButton(android.R.string.cancel,null).create();
        grid.setOnItemClickListener((parent,view,index,id)->{
            prefs.edit().putInt("continuum.sky",index).apply();
            dialog.dismiss();display();
        });
        dialog.show();
        if(prefs.contains("continuum.sky")) grid.setSelection(Math.max(0,selected-(wide?4:2)));
    }
    private Bitmap wallBitmap;
    private int wallLoaded=-1,wallRequested=-1;
    private final java.util.concurrent.ExecutorService artwork=java.util.concurrent.Executors.newSingleThreadExecutor();
    private class Sky extends View{
        boolean still;
        final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
        final RectF rect=new RectF();
        final int sky=Math.max(0,Math.min(WALL_NAMES.length-1,prefs.getInt("continuum.sky",2)));
        Sky(){
            super(BrowserActivity.this);
            if(wallLoaded==sky){wallRequested=-1;return;}
            if(wallRequested==sky)return;
            wallRequested=sky;
            artwork.execute(()->{
                Bitmap art=BitmapFactory.decodeResource(getResources(),WALL_ART[sky]);
                runOnUiThread(()->{
                    if(isDestroyed() || wallRequested!=sky)return;
                    wallRequested=-1;
                    if(art==null)return;
                    wallLoaded=sky;wallBitmap=art;
                    invalidate();content.invalidate();
                    for(Sky v:new java.util.ArrayList<>(skyViews))if(v!=null)v.invalidate();
                });
            });
        }
        @Override protected void onAttachedToWindow(){super.onAttachedToWindow();skyViews.add(this);}
        @Override protected void onDetachedFromWindow(){skyViews.remove(this);super.onDetachedFromWindow();}
        @Override protected void onDraw(Canvas c){
            c.drawColor(INK);
            if(wallLoaded!=sky || wallBitmap==null)return;
            boolean live=!still && !address.hasFocus() && !isStopped && hasWindowFocus() && isShown() && !eco() && android.animation.ValueAnimator.areAnimatorsEnabled();
            double t=live?(SystemClock.elapsedRealtime()%120000)*Math.PI/60000:0;
            float w=getWidth(),h=getHeight(),scale=Math.max(w/wallBitmap.getWidth(),h/wallBitmap.getHeight())*(live?1.055f:1f);
            float dw=scale*wallBitmap.getWidth(),dh=scale*wallBitmap.getHeight();
            float x=(w-dw)*.5f+w*.021f*(float)Math.sin(t*3), y=(h-dh)*.5f+h*.017f*(float)Math.sin(t*2);
            rect.set(x,y,x+dw,y+dh);
            paint.setAlpha(255);c.drawBitmap(wallBitmap,null,rect,paint);
            c.drawColor(0x52000000);
            if(live){
                int radius=dp(1);
                for(int j=1;j<=40;j++){
                    paint.setColor(Color.argb((int)(66+56*Math.sin(t*4+j)),255,255,255));
                    c.drawCircle(w*(float)(.5+.5*Math.cos(j*53+t)),h*(float)(.5+.5*Math.sin(j*19+t)),radius,paint);
                }
                postInvalidateDelayed(37);
            }
        }
        @Override public void onWindowFocusChanged(boolean focused){super.onWindowFocusChanged(focused);invalidate();}
    }
    private final java.util.Set<Sky> skyViews=new java.util.HashSet<>();

    private final Connect connect=new Connect();
    @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);handleLink(intent);}
    private void handleLink(Intent intent){
        if(SearchWidget.ACTION.equals(intent.getAction())){
            intent.setAction(Intent.ACTION_MAIN);
            if(!active.secret){open();address.post(this::focusAddress);}
            return;
        }
        Uri u=intent.getData();
        if(u!=null && "vanta".equals(u.getScheme()) && "pair".equals(u.getHost()) && !active.secret){
            connect.reset();connect.code=u.toString();intent.setData(null);connect.show();
        }
    }
    @Override protected void onActivityResult(int request,int result,Intent i){
        super.onActivityResult(request,result,i);
        if(request==PhotoSave.REQUEST){photos.result(result==RESULT_OK&&i!=null?i.getData():null);return;}
        if(request==19 && result==RESULT_OK && i!=null && i.getData()!=null)connect.largeDestination(i.getData());
        if(request==16){
            byte[] data=connect.pending;connect.pending=null;
            if(result==RESULT_OK && data!=null && i!=null && i.getData()!=null){
                new Thread(()->{
                    try(java.io.OutputStream out=getContentResolver().openOutputStream(i.getData(),"wt")){out.write(data);}
                    catch(Exception e){runOnUiThread(()->flash(tr("Save failed","Не удалось сохранить файл")));}
                }).start();
            }
        }
        if(request==15 && result==RESULT_OK && i!=null && !active.secret)connect.upload(i);
    }
    private final class Connect{
        String code="",state="";volatile String client=java.util.UUID.randomUUID().toString();
        boolean busy=false;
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
        }
        void show(){
            if(isDestroyed() || isFinishing() || active.secret)return;
            if(dialog!=null){AlertDialog old=dialog;dialog=null;old.dismiss();}
            AlertDialog.Builder b=new AlertDialog.Builder(BrowserActivity.this).setTitle("VANTA Link 2.0");
            if(state.isEmpty()){
                EditText key=new EditText(BrowserActivity.this);
                key.setSingleLine();key.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);
                key.setHint("vanta://pair");key.setText(code);
                key.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
                String ip=Uri.parse(code).isHierarchical()?Uri.parse(code).getQueryParameter("ip"):null;
                b.setView(key).setMessage(tr("Scan with Camera or paste the QR link from your PC.","Отсканируйте камерой QR-код на ПК или вставьте ссылку.")+(ip==null?"":"\n"+ip))
                    .setPositiveButton(tr("Connect","Подключить"),(d,i)->{code=key.getText().toString().trim();poll();})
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
                    items.add(tr("Send text","Отправить текст"));tasks.add(()->{
                        EditText t=new EditText(BrowserActivity.this);
                        new AlertDialog.Builder(BrowserActivity.this).setView(t).setPositiveButton(tr("Send","Отправить"),(d,i)->send("text","Text",t.getText().toString())).show();
                    });
                    items.add(tr("Share clipboard","Поделиться буфером обмена"));tasks.add(()->{
                        android.content.ClipboardManager clipboard=getSystemService(android.content.ClipboardManager.class);
                        ClipData clip=clipboard.getPrimaryClip();
                        if(clip==null || clip.getItemCount()==0 || clip.getItemAt(0).getText()==null){flash(tr("No text","Нет текста"));return;}
                        String text=clip.getItemAt(0).getText().toString();
                        new AlertDialog.Builder(BrowserActivity.this).setTitle(tr("Send clipboard text?","Отправить текст?"))
                            .setMessage(text.substring(0,Math.min(320,text.length()))).setNegativeButton(android.R.string.cancel,null)
                            .setPositiveButton(tr("Send","Отправить"),(d,n)->send("text","Text",text)).show();
                    });
                    items.add(tr("Send bookmarks","Отправить закладки"));tasks.add(()->send("marks","Bookmarks",new JSONArray(marks.subList(0,Math.min(500,marks.size()))).toString()));
                    items.add(tr("File · 100 MiB or batch · 8 MiB","Файл до 100 МиБ или пакет до 8 МиБ"));
                    tasks.add(()->startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true).setType("*/*").addCategory(Intent.CATEGORY_OPENABLE),15));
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
        void accept(JSONObject p)throws Exception{
            String data=p.getString("data");
            switch(p.getString("kind")){
                case "text":
                    TextView text=new TextView(BrowserActivity.this);text.setTextIsSelectable(true);text.setText(data);
                    ScrollView scroll=new ScrollView(BrowserActivity.this);scroll.addView(text);
                    new AlertDialog.Builder(BrowserActivity.this).setTitle("VANTA Link").setView(scroll).setNeutralButton(tr("Copy","Копировать"),(d,i)->getSystemService(android.content.ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("VANTA",data))).setPositiveButton(android.R.string.ok,null).show();break;
                case "link":openReceived(data);break;
                case "resume":{
                    JSONObject j=new JSONObject(data);String url=j.getString("url");
                    double r=j.getDouble("ratio"),t=j.getDouble("seconds");
                    if(!active.secret&&allowed(url)&&r>=0&&r<=1&&t>=0&&t<=604800){
                        if(!Relay.entry(url,-1,0))throw new JSONException("Invalid address");
                        Tab tab=new Tab();tab.url=url;tab.resumeUrl=url;tab.resumeRatio=r;tab.resumeTime=t;
                        tabs.add(tab);remember(url);switchTo(tab);
                    }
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
            if(busy||active.secret || isDestroyed() || automatic&&!watching())return;
            if(!automatic)busy=true;
            int ticket=++refreshTicket;
            AlertDialog source=dialog;
            JSONArray listed="poll".equals(op)?listing():null;
            String id=client,link=code;
            long seq=offer==null?0:offer.optLong("seq");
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
                    JSONObject nextOffer=result.optJSONObject("offer");
                    ArrayList<String> fresh=offeredTabs(result);
                    boolean changed=!nextState.equals(state) || !live.equals(fresh)
                        || (nextOffer==null?0:nextOffer.optLong("seq"))!=seq;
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
                            accept(payload);
                        }catch(Exception e){flash(tr("Transfer failed","Ошибка передачи"));}
                    }else show();
                });
            }).start();
        }
    }
}
