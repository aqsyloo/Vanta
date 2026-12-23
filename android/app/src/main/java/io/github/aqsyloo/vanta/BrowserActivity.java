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
            FAINT=0xff999aa1, MINT=0xff42e8d0, FILL=-1, WRAP=-2;
    private static final class Tab {
        String url="", title="";
        WebView page;
        boolean failed, loading, secret;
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
        b.setBackgroundResource(android.R.drawable.list_selector_background);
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
        prefs=getSharedPreferences("phantom",MODE_PRIVATE);
        ru=prefs.getBoolean("ru",Locale.getDefault().getLanguage().equals("ru"));
        try {
            JSONArray a=new JSONArray(prefs.getString("marks","[]"));
            for(int i=0;i<a.length();i++) {
                String url=a.optString(i);
                if(allowed(url)) marks.add(url);
            }
        } catch(JSONException ignored) {}
        restore();
        if(Build.VERSION.SDK_INT>=30) getWindow().setDecorFitsSystemWindows(false);
        layout();
        handleLink(getIntent());
    }

    @Override public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        if(wide!=(c.screenWidthDp>=600)) layout();
    }
    private void layout() {
        if(content!=null) content.removeAllViews();
        wide=getResources().getConfiguration().screenWidthDp>=600;
        root=row(true);
        root.setBackgroundColor(INK);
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
        counter.setBackgroundResource(android.R.drawable.list_selector_background);
        counter.setOnClickListener(v->overview());
        top.addView(counter,dp(48),dp(48));
        ImageButton plus=button(R.drawable.add,tr("New tab","Новая вкладка"),this::open);
        plus.setColorFilter(MINT);
        top.addView(plus);
        root.addView(top,FILL,dp(52));

        LinearLayout bar=row(false), nav=row(false), field=row(false);
        bar.setPadding(dp(8),dp(4),dp(8),dp(4));
        back=button(R.drawable.back,tr("Back","Назад"),this::goBack);
        next=button(R.drawable.forward,tr("Forward","Вперёд"),()->active.page.goForward());
        nav.addView(back); nav.addView(next);
        nav.addView(button(R.drawable.book,tr("Bookmarks","Закладки"),this::bookmarks));
        star=button(R.drawable.star,tr("Bookmark","В закладки"),()->toggle(active.url));
        nav.addView(star);
        TextView menu=text("⋯",24,WHITE);menu.setContentDescription(tr("Menu","Меню"));
        menu.setOnClickListener(v->menu());nav.addView(menu,dp(48),FILL);
        TextView language=text(ru?"EN":"RU",14,MINT);
        language.setContentDescription(tr("Switch to Russian","Перейти на английский"));
        language.setOnClickListener(v->{
            ru=!ru;
            prefs.edit().putBoolean("ru",ru).apply();
            layout();
        });
        nav.addView(language,dp(48),FILL);
        if(wide) bar.addView(nav,WRAP,FILL);
        field.setBackground(pill(PANEL,24));
        ImageButton find=button(R.drawable.find,tr("Search","Поиск"),this::focusAddress);
        find.setColorFilter(FAINT);
        field.addView(find);
        address=new EditText(this);
        address.setTextColor(WHITE);
        address.setHintTextColor(0xff93959e);
        address.setHint(tr("Search or enter an address","Поиск или адрес"));
        address.setSingleLine(true);
        address.setTextSize(15);
        address.setBackground(null);
        address.setPadding(0,0,0,0);
        address.setSelectAllOnFocus(true);
        address.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_URI|InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        address.setImeOptions(EditorInfo.IME_ACTION_GO|EditorInfo.IME_FLAG_NO_EXTRACT_UI);
        address.setOnEditorActionListener((v,action,key)->{
            if(action!=EditorInfo.IME_ACTION_GO && (key==null || key.getKeyCode()!=KeyEvent.KEYCODE_ENTER)) return false;
            if(key==null || key.getAction()==KeyEvent.ACTION_DOWN) submit(v.getText().toString());
            return true;
        });
        address.setOnFocusChangeListener((v,focused)->{
            if(!focused) address.setText(active.url);
        });
        field.addView(address,flex());
        refresh=button(R.drawable.reload,tr("Reload or stop","Обновить или остановить"),()->{
            if(active.loading) { active.page.stopLoading(); active.loading=false; sync(); }
            else if(active.failed) visit(active.url);
            else active.page.reload();
        });
        field.addView(refresh);
        bar.addView(field,flex());
        root.addView(bar,FILL,dp(56));
        progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);
        root.addView(progress,FILL,dp(2));
        content=new FrameLayout(this);
        root.addView(content,new LinearLayout.LayoutParams(FILL,0,1f));
        if(!wide) root.addView(nav,FILL,dp(52));
        setContentView(root);
        root.requestFocus();
        display();
    }

    private void focusAddress() {
        address.requestFocus();
        address.selectAll();
        getSystemService(InputMethodManager.class).showSoftInput(address,InputMethodManager.SHOW_IMPLICIT);
    }
    private void unfocus() {
        root.requestFocus();
        getSystemService(InputMethodManager.class).hideSoftInputFromWindow(root.getWindowToken(),0);
    }
    private String caption(Tab tab) {
        return (tab.secret?"◈  ":"")+(tab.group.isEmpty()?"":tab.group+"  /  ")+tabTitle(tab);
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
        tally.setText(count>99?"99+":Integer.toString(count));
        tally.setTextSize(count>99?11:13);
        counter.setContentDescription(tr("All tabs","Все вкладки")+", "+count);
    }
    private void overview(){
        unfocus();
        final boolean secret=active.secret;
        Dialog dialog=new Dialog(this);
        dialog.requestWindowFeature(Window.FEATURE_NO_TITLE);
        Window window=dialog.getWindow();
        if(secret)window.addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        window.setBackgroundDrawable(pill(0xff111418,26));
        window.setDimAmount(.65f);
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE|WindowManager.LayoutParams.SOFT_INPUT_STATE_HIDDEN);
        LinearLayout sheet=row(true);
        sheet.setPadding(dp(14),dp(10),dp(14),dp(18));
        sheet.setFocusableInTouchMode(true);
        LinearLayout head=row(false);
        TextView done=text(tr("Done","Готово"),15,MINT);
        done.setOnClickListener(v->dialog.dismiss());
        head.addView(done,dp(70),dp(48));
        TextView title=text("",17,WHITE);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        head.addView(title,flex());
        ImageButton add=button(R.drawable.add,tr("New tab","Новая вкладка"),()->{dialog.dismiss();open();});
        add.setColorFilter(MINT);
        head.addView(add);
        sheet.addView(head,FILL,dp(52));

        EditText query=new EditText(this);
        query.setHint(tr("Title, address or group","Название, адрес или группа"));
        query.setHintTextColor(FAINT);query.setTextColor(WHITE);
        query.setSingleLine(true);query.setTextSize(15);
        query.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
        query.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        query.setImeOptions(EditorInfo.IME_ACTION_DONE|EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);
        query.setPadding(dp(16),0,dp(16),0);
        query.setBackground(pill(PANEL,18));
        sheet.addView(query,FILL,dp(48));
        ListView list=new ListView(this);
        list.setDivider(null);
        list.setPadding(0,dp(12),0,0);
        list.setClipToPadding(false);
        list.setItemsCanFocus(true);
        TextView empty=text(tr("No matching tabs","Вкладок не найдено"),15,FAINT);
        sheet.addView(list,new LinearLayout.LayoutParams(FILL,0,1f));
        sheet.addView(empty,new LinearLayout.LayoutParams(FILL,0,1f));
        list.setEmptyView(empty);

        class TabAdapter extends BaseAdapter {
            final ArrayList<Tab> found=new ArrayList<>();
            void filter(){
                String q=query.getText().toString().trim().toLowerCase(Locale.ROOT);
                found.clear();
                ArrayList<Tab> visible=visibleTabs();
                title.setText((secret?tr("Private","Приватные"):tr("All tabs","Все вкладки"))+" · "+visible.size());
                for(Tab tab:visible){
                    if((caption(tab)+" "+tab.url).toLowerCase(Locale.ROOT).contains(q))found.add(tab);
                }
                notifyDataSetChanged();
            }
            public int getCount(){return found.size();}
            public Tab getItem(int position){return found.get(position);}
            public long getItemId(int position){return position;}
            public View getView(int position,View convert,ViewGroup parent){
                Tab tab=getItem(position);
                LinearLayout item;
                if(convert==null){
                    item=row(false);
                    item.setPadding(dp(10),0,0,0);
                    ImageView icon=new ImageView(BrowserActivity.this);
                    item.addView(icon,dp(24),dp(24));
                    LinearLayout stack=row(true);
                    stack.setPadding(dp(12),0,dp(4),0);
                    TextView name=text("",16,WHITE),host=text("",12,FAINT);
                    name.setGravity(Gravity.START|Gravity.CENTER_VERTICAL);
                    host.setGravity(Gravity.START|Gravity.CENTER_VERTICAL);
                    stack.addView(name,FILL,dp(26));stack.addView(host,FILL,dp(20));
                    item.addView(stack,new LinearLayout.LayoutParams(0,dp(68),1f));
                    item.addView(button(R.drawable.close,"",()->{}));
                }else item=(LinearLayout)convert;
                boolean selected=tab==active;
                item.setBackground(pill(selected?0xff163332:0xff16191e,16));
                ImageView icon=(ImageView)item.getChildAt(0);
                icon.setImageResource(selected?R.drawable.current_tab:R.drawable.mark);
                icon.setColorFilter(selected?MINT:FAINT);
                LinearLayout stack=(LinearLayout)item.getChildAt(1);
                TextView name=(TextView)stack.getChildAt(0),host=(TextView)stack.getChildAt(1);
                String caption=tabTitle(tab);
                name.setText(caption);name.setTextColor(selected?MINT:WHITE);
                host.setText((tab.group.isEmpty()?"":tab.group+"  ·  ")+(tab.url.isEmpty()?"VANTA":Uri.parse(tab.url).getHost()));
                item.setOnClickListener(v->{dialog.dismiss();switchTo(tab);});
                item.setContentDescription(tr("Switch to ","Перейти на ")+caption);
                ImageButton close=(ImageButton)item.getChildAt(2);
                close.setContentDescription(tr("Close tab, ","Закрыть вкладку, ")+caption);
                close.setOnClickListener(v->{
                    boolean last=visibleTabs().size()==1;
                    if(last)dialog.dismiss();
                    BrowserActivity.this.close(tab);
                    if(!last)filter();
                });
                return item;
            }
        }
        TabAdapter adapter=new TabAdapter();
        list.setAdapter(adapter);
        adapter.filter();
        list.setSelection(Math.max(0,adapter.found.indexOf(active)-2));
        query.addTextChangedListener(new TextWatcher(){
            public void beforeTextChanged(CharSequence s,int a,int b,int c){}
            public void onTextChanged(CharSequence s,int a,int b,int c){adapter.filter();}
            public void afterTextChanged(Editable s){}
        });
        dialog.setContentView(sheet);
        sheet.requestFocus();
        dialog.show();
        int w=getResources().getDisplayMetrics().widthPixels,h=getResources().getDisplayMetrics().heightPixels;
        window.setLayout(Math.min(dp(560),w-dp(24)),Math.min(dp(680),(int)(h*.77)));
    }
    private void tabsView() {
        strip.removeAllViews();
        ArrayList<Tab> visible=visibleTabs();
        updateCount(visible.size());
        for(Tab tab:visible) {
            LinearLayout chip=row(false);
            tab.caption=text(caption(tab),14,tab==active?WHITE:FAINT);
            tab.caption.setGravity(Gravity.CENTER_VERTICAL);
            tab.caption.setPadding(dp(12),0,0,0);
            tab.caption.setOnClickListener(v->switchTo(tab));
            tab.caption.setOnLongClickListener(v->{switchTo(tab);groups();return true;});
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
            chip.setBackground(pill(tab==active?0xff26282e:INK,15));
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
    private void open() {
        Tab tab=new Tab();tab.secret=active.secret;tab.group=active.group;
        tabs.add(tab);
        switchTo(tab);
    }
    private void switchTo(Tab tab) {
        unfocus();
        if(active!=tab && active.page!=null) active.page.onPause();
        active=tab;save();
        if(active.page!=null) active.page.onResume();
        display();
    }
    private void dispose(Tab tab) {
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
        tabs.remove(i);
        dispose(tab);
        clearProfiles();
        if(tabs.isEmpty()){Tab blank=new Tab();tabs.add(blank);switchTo(blank);}
        else if(tab==active){
            ArrayList<Tab> same=visibleTabs();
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
    private void display() {
        if(active.secret)getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
        address.setImportantForAutofill(active.secret?View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS:View.IMPORTANT_FOR_AUTOFILL_AUTO);
        address.setImeOptions(EditorInfo.IME_ACTION_GO|EditorInfo.IME_FLAG_NO_EXTRACT_UI|(active.secret?EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING:0));
        if(active.page==null && allowed(active.url)){visit(active.url);return;}
        tabsView();
        content.removeAllViews();
        address.setText(active.url);
        if(active.page!=null && !active.failed) {
            content.addView(active.page,FILL,FILL);
        } else {
            LinearLayout home=row(true);
            content.addView(new Sky(),FILL,FILL);
            ImageView mark=new ImageView(this);
            mark.setImageResource(R.drawable.mark);
            home.addView(mark,dp(84),dp(84));
            TextView word=text("VANTA",32,WHITE);
            word.setTypeface(Typeface.DEFAULT_BOLD);
            word.setLetterSpacing(.18f);
            home.addView(word,WRAP,dp(64));
            TextView subtitle=text(active.failed?tr("Page unavailable","Страница недоступна"):(active.secret?tr("PRIVATE","ПРИВАТНАЯ"):"PULSE"),12,MINT);
            if(!active.failed)subtitle.setLetterSpacing(.34f);
            home.addView(subtitle,WRAP,dp(28));
            TextView action=text(active.failed?tr("Try again","Повторить"):tr("Search the web","Начать поиск"),16,MINT);
            action.setBackground(pill(0xaa163e3c,24));
            action.setPadding(dp(18),0,dp(18),0);
            action.setOnClickListener(v->{if(active.failed) visit(active.url);else focusAddress();});
            LinearLayout.LayoutParams button=new LinearLayout.LayoutParams(WRAP,dp(48));
            button.topMargin=dp(16);
            home.addView(action,button);
            if(!active.failed && !active.secret)shortcuts(home);
            ScrollView scroll=new ScrollView(this);scroll.setFillViewport(true);scroll.addView(home,FILL,WRAP);
            content.addView(scroll,FILL,FILL);
        }
        sync();
    }
    private void sync() {
        WebView w=active.page;
        if(!address.hasFocus() && !address.getText().toString().equals(active.url))
            address.setText(active.url);
        enabled(back,w!=null && w.canGoBack());
        enabled(next,w!=null && w.canGoForward());
        enabled(star,w!=null && !active.secret);
        star.setImageResource(!active.secret && marks.contains(active.url)?R.drawable.saved:R.drawable.star);
        star.setColorFilter(!active.secret && marks.contains(active.url)?MINT:WHITE);
        enabled(refresh,w!=null);
        refresh.setImageResource(active.loading?R.drawable.close:R.drawable.reload);
        progress.setVisibility(active.loading?View.VISIBLE:View.INVISIBLE);
        progress.setProgress(w==null?0:w.getProgress());
    }

    private static boolean allowed(String url) {
        if(url==null) return false;
        Uri u=Uri.parse(url);
        return "https".equalsIgnoreCase(u.getScheme()) && !TextUtils.isEmpty(u.getHost())
                && u.getUserInfo()==null && url.indexOf('\\')<0;
    }
    private void submit(String input) {
        String s=input.trim();
        if(s.isEmpty()) return;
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
        unfocus();
        Tab tab=active;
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
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest request){
                String h=request.getUrl().getHost();
                if(!shield || request.isForMainFrame() || h==null)return null;
                h=h.toLowerCase(Locale.ROOT);
                for(String domain:blocked)if(h.equals(domain)||h.endsWith("."+domain))
                    return new WebResourceResponse("text/plain","utf-8",new java.io.ByteArrayInputStream(new byte[0]));
                return null;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r) {
                return r.isForMainFrame() && !allowed(r.getUrl().toString());
            }
            @Override public void onPageStarted(WebView w,String url,Bitmap favicon) {
                if(w!=tab.page || !allowed(url)) return;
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
        if(!allowed(url))return;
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
        if(address.hasFocus()) unfocus();
        else if(active.page!=null && active.page.canGoBack()) {
            if(active.failed) { active.failed=false;display(); }
            active.page.goBack();
        } else if(tabs.size()>1) close(active);
        else if(!active.url.isEmpty()) close(active);
        else finish();
    }
    @Override public void onBackPressed() { goBack(); }
    @Override protected void onPause() {
        if(active!=null && active.page!=null) active.page.onPause();
        save();super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        if(active!=null && active.page!=null) active.page.onResume();
    }
    @Override protected void onDestroy() {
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
            for(int i=0;i<a.length() && i<24;i++) {
                JSONObject o=a.getJSONObject(i);
                if(!allowed(o.optString("url"))) continue;
                Tab tab=new Tab();
                tab.url=o.optString("url");tab.group=o.optString("group");
                tabs.add(tab);
            }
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
            int current=0;
            for(Tab t:tabs)if(!t.secret && allowed(t.url)){
                if(t==active)current=a.length();
                a.put(new JSONObject().put("url",t.url).put("group",t.group));
            }
            while(a.length()>24){
                if(current>0){a.remove(0);current--;}else a.remove(a.length()-1);
            }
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
    private void menu(){
        String[] common={active.secret?tr("Normal tabs","Обычные вкладки"):tr("Private tabs","Приватные вкладки"),
                tr("Tab groups","Группы вкладок"),tr("Wallpaper","Обои"),tr("Search","Поиск")+" · "+engines[prefs.getInt("engine",0)],
                tr("Ad and tracker filter","Фильтр рекламы и трекеров")+"  "+(shield?"✓":"–")};
        ArrayList<String> entries=new ArrayList<>(java.util.Arrays.asList(common));
        if(!active.secret)java.util.Collections.addAll(entries,"VANTA Connect",tr("History","История"),tr("Downloads","Загрузки"),tr("Translate page","Перевести страницу"));
        new AlertDialog.Builder(this).setTitle("VANTA   /   PULSE").setItems(entries.toArray(new String[0]),(d,i)->{
            switch(i){
                case 0:
                    if(!active.secret && !profiles){flash(tr("Private profiles require a newer WebView","Для приватных вкладок обновите WebView"));break;}
                    for(int n=tabs.size()-1;n>=0;n--){
                        if(tabs.get(n).secret!=active.secret){switchTo(tabs.get(n));return;}
                    }
                    Tab tab=new Tab();tab.secret=!active.secret;
                    tabs.add(tab);switchTo(tab);break;
                case 1: groups();break;
                case 2: choose("sky",entries.get(i),new String[]{"Pulse","Nebula","Solar",tr("Still","Статика")});break;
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
                    try{startActivity(new Intent(DownloadManager.ACTION_VIEW_DOWNLOADS));}
                    catch(ActivityNotFoundException e){flash(tr("Open Downloads in Files","Откройте загрузки в Файлах"));}
                    break;
                case 8:
                    if(!allowed(active.url)){flash(tr("Open a page first","Сначала откройте страницу"));break;}
                    String url=active.url;
                    new AlertDialog.Builder(this).setMessage(tr("Share this URL with Google Translate?","Передать адрес страницы в Google Переводчик?"))
                        .setNegativeButton(android.R.string.cancel,null).setPositiveButton(android.R.string.ok,(dlg,n)->{
                            open();visit("https://translate.google.com/translate?sl=auto&tl="+(ru?"ru":"en")+"&u="+Uri.encode(url));
                        }).show();break;
            }
        }).show();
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
        new AlertDialog.Builder(this).setTitle(tr("Tab groups","Группы вкладок")).setView(name).setItems(list,(d,i)->switchTo(visible.get(i)))
            .setPositiveButton(tr("Apply","Применить"),(d,i)->{
                String s=name.getText().toString().trim();active.group=s.substring(0,Math.min(36,s.length()));save();tabsView();
            }).show();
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
                    getSystemService(DownloadManager.class).enqueue(r);
                }catch(Exception e){flash(tr("Download failed","Ошибка загрузки"));}
            }).show();
    }
    private void shortcuts(LinearLayout home){
        LinearLayout links=row(false);
        String[] defaults={"https://github.com","https://www.youtube.com","https://wikipedia.org"};
        for(int i=0;i<(marks.isEmpty()?3:Math.min(3,marks.size()));i++){
            String url=marks.isEmpty()?defaults[i]:marks.get(i);
            String host=Uri.parse(url).getHost().replaceFirst("^www\\.","");
            LinearLayout col=row(true);
            TextView letter=text(host.substring(0,1).toUpperCase(Locale.ROOT),18,WHITE);
            letter.setBackground(pill(0x362a5157,15));
            col.addView(letter,dp(46),dp(46));
            col.addView(text(host.split("\\.")[0],12,WHITE),dp(76),dp(32));
            col.setOnClickListener(v->visit(url));
            links.addView(col,dp(86),WRAP);
        }
        links.setPadding(0,dp(26),0,0);home.addView(links);
    }
    private class Sky extends View{
        final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);
        final int sky=prefs.getInt("sky",0);
        final int tint=new int[]{0x4271ffda,0x596f76e6,0x58ff813f,0x227e7e7e}[sky];
        Sky(){super(BrowserActivity.this);}
        @Override protected void onDraw(Canvas c){
            float w=getWidth(),h=getHeight(),r=Math.min(w,h);
            if(r<=0)return;
            double t=android.animation.ValueAnimator.areAnimatorsEnabled()?SystemClock.uptimeMillis()*.00006:0;
            float x=w*.84f+(float)Math.cos(t)*dp(12),y=h*.7f+(float)Math.sin(t)*dp(14);
            paint.setShader(new RadialGradient(x,y,r*.85f,tint,INK,Shader.TileMode.CLAMP));c.drawPaint(paint);paint.setShader(null);
            if(sky==3)return;
            paint.setColor(0x80ffffff);
            for(int i=0;i<146;i++)c.drawCircle(w*(i*.618f%1),h*((i*i+1)*.381f%1),dp(1)*(.23f+i%3*.23f),paint);
            c.translate(x,y);c.rotate(-19);
            paint.setColor(tint);paint.setStyle(Paint.Style.STROKE);
            for(int i=0;i<26;i++){float a=r*(.76f+i*.02f);c.drawOval(-a,-a*.15f,a,a*.15f,paint);}
            paint.setStyle(Paint.Style.FILL);
            paint.setShader(new LinearGradient(0,-r*.23f,0,-r*.04f,tint|0xff000000,0xff04070a,Shader.TileMode.CLAMP));
            c.drawCircle(0,0,r*.21f,paint);paint.setShader(null);
            if(t>0 && hasWindowFocus() && isShown())postInvalidateDelayed(66);
        }
        @Override public void onWindowFocusChanged(boolean focused){super.onWindowFocusChanged(focused);if(focused)invalidate();}
    }

    private final Connect connect=new Connect();
    @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);handleLink(intent);}
    private void handleLink(Intent intent){
        Uri u=intent.getData();
        if(u!=null && "vanta".equals(u.getScheme()) && "pair".equals(u.getHost()) && !active.secret){
            connect.reset();connect.code=u.toString();intent.setData(null);connect.show();
        }
    }
    @Override protected void onActivityResult(int request,int result,Intent i){
        super.onActivityResult(request,result,i);
        if(request==16){
            byte[] data=connect.pending;connect.pending=null;
            if(result==RESULT_OK && data!=null && i!=null && i.getData()!=null){
                new Thread(()->{
                    try(java.io.OutputStream out=getContentResolver().openOutputStream(i.getData(),"wt")){out.write(data);}
                    catch(Exception e){runOnUiThread(()->flash(tr("Save failed","Не удалось сохранить файл")));}
                }).start();
            }
        }
        if(request==15 && result==RESULT_OK && i!=null && i.getData()!=null && !active.secret)connect.upload(i.getData());
    }
    private final class Connect{
        String code="",client=java.util.UUID.randomUUID().toString(),state="";
        boolean busy=false;
        JSONObject offer;
        AlertDialog dialog;
        void reset(){
            if(dialog!=null)dialog.dismiss();
            code="";client=java.util.UUID.randomUUID().toString();state="";busy=false;offer=null;
        }
        void show(){
            if(isDestroyed() || isFinishing() || active.secret)return;
            if(dialog!=null)dialog.dismiss();
            AlertDialog.Builder b=new AlertDialog.Builder(BrowserActivity.this).setTitle("VANTA Connect");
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
                if(offer!=null){
                    items.add(tr("Accept","Принять")+" · "+offer.optString("kind")+" · "+offer.optString("title")+" ("+offer.optInt("size")+" B)");
                    tasks.add(()->request("take","","",""));
                    items.add(tr("Decline","Отклонить"));tasks.add(()->request("reject","","",""));
                }
                if("paired".equals(state)||"sent".equals(state)||"busy".equals(state)||"limit".equals(state)){
                    if(allowed(active.url)){
                        items.add(tr("Send current tab","Отправить вкладку"));tasks.add(()->send("link",active.title,active.url));
                    }
                    items.add(tr("Send text","Отправить текст"));tasks.add(()->{
                        EditText t=new EditText(BrowserActivity.this);
                        new AlertDialog.Builder(BrowserActivity.this).setView(t).setPositiveButton(tr("Send","Отправить"),(d,i)->send("text","Text",t.getText().toString())).show();
                    });
                    items.add(tr("Send bookmarks","Отправить закладки"));tasks.add(()->send("marks","Bookmarks",new JSONArray(marks.subList(0,Math.min(500,marks.size()))).toString()));
                    items.add(tr("Send file up to 4 MiB","Отправить файл до 4 МиБ"));
                    tasks.add(()->startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*").addCategory(Intent.CATEGORY_OPENABLE),15));
                }
                b.setItems(items.toArray(new String[0]),(d,n)->tasks.get(n).run())
                    .setNegativeButton(tr("Disconnect","Отключиться"),(d,i)->reset());
            }
            dialog=b.show();
        }
        void upload(Uri uri){
            String id=client;
            new Thread(()->{
                try(java.io.InputStream stream=getContentResolver().openInputStream(uri);
                    java.io.ByteArrayOutputStream data=new java.io.ByteArrayOutputStream()){
                    byte[] buf=new byte[32768];int n;
                    while((n=stream.read(buf))!=-1){if(data.size()+n>4194304)throw new java.io.IOException();data.write(buf,0,n);}
                    String title="Vanta.bin";
                    try(android.database.Cursor c=getContentResolver().query(uri,new String[]{"_display_name"},null,null,null)){
                        if(c!=null && c.moveToFirst() && !c.isNull(0))title=c.getString(0);
                    }
                    String name=title,body=android.util.Base64.encodeToString(data.toByteArray(),android.util.Base64.NO_WRAP);
                    runOnUiThread(()->{if(id.equals(client))send("file",name,body);});
                }catch(Exception e){runOnUiThread(()->flash(tr("Cannot read file or over 4 MiB","Файл недоступен или больше 4 МиБ")));}
            }).start();
        }
        void accept(JSONObject p)throws Exception{
            String data=p.getString("data");
            switch(p.getString("kind")){
                case "text":
                    TextView text=new TextView(BrowserActivity.this);text.setTextIsSelectable(true);text.setText(data);
                    ScrollView scroll=new ScrollView(BrowserActivity.this);scroll.addView(text);
                    new AlertDialog.Builder(BrowserActivity.this).setTitle("VANTA Connect").setView(scroll).setPositiveButton(android.R.string.ok,null).show();break;
                case "link":if(allowed(data)){open();visit(data);}break;
                case "marks":
                    JSONArray list=new JSONArray(data);
                    for(int i=0;i<Math.min(500,list.length());i++){
                        String url=list.optString(i);
                        if(allowed(url) && !marks.contains(url))marks.add(url);
                    }
                    prefs.edit().putString("marks",new JSONArray(marks).toString()).apply();display();break;
                case "file":
                    byte[] bytes=android.util.Base64.decode(data,android.util.Base64.NO_WRAP);
                    if(bytes.length>4194304)throw new java.io.IOException();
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
            if(busy||active.secret || isDestroyed())return;
            busy=true;
            String id=client,link=code;
            int seq=offer==null?0:offer.optInt("seq");
            new Thread(()->{
                JSONObject response;
                try{
                    JSONObject body=new JSONObject().put("op",op).put("client",id).put("name","VANTA · Android")
                        .put("kind",kind).put("title",title).put("data",data).put("seq",seq);
                    response=PulseTransport.exchange(Uri.parse(link),body);
                }catch(Exception e){response=new JSONObject();}
                JSONObject result=response;
                runOnUiThread(()->{
                    if(!client.equals(id) || isDestroyed())return;
                    busy=false;state=result.optString("state","error");offer=result.optJSONObject("offer");
                    if(active.secret)return;
                    if(op.equals("take") && result.has("payload")){
                        try{accept(result.getJSONObject("payload"));}catch(Exception e){flash(tr("Transfer failed","Ошибка передачи"));}
                    }else show();
                });
            }).start();
        }
    }
}
