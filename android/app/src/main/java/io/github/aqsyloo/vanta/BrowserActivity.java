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

public final class BrowserActivity extends Activity {
    private static final int INK=0xff0c0d10, PANEL=0xff202126, WHITE=0xfffafafa,
            FAINT=0xff999aa1, MINT=0xff42e8d0, FILL=-1, WRAP=-2;
    private static final class Tab {
        String url="", title="";
        WebView page;
        boolean failed, loading;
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
        tabs.add(active=new Tab());
        if(Build.VERSION.SDK_INT>=30) getWindow().setDecorFitsSystemWindows(false);
        layout();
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
        if(!tab.title.isEmpty()) return tab.title;
        if(!tab.url.isEmpty()) return Uri.parse(tab.url).getHost();
        return tr("New tab","Новая вкладка");
    }
    private void tabsView() {
        strip.removeAllViews();
        for(Tab tab:tabs) {
            LinearLayout chip=row(false);
            tab.caption=text(caption(tab),14,tab==active?WHITE:FAINT);
            tab.caption.setGravity(Gravity.CENTER_VERTICAL);
            tab.caption.setPadding(dp(12),0,0,0);
            tab.caption.setOnClickListener(v->switchTo(tab));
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
            int i=tabs.indexOf(active);
            View chip=strip.getChildAt(i);
            if(chip!=null) rail.smoothScrollTo(chip.getLeft()+(chip.getWidth()-rail.getWidth())/2,0);
        });
    }
    private void open() {
        Tab tab=new Tab();
        tabs.add(tab);
        switchTo(tab);
    }
    private void switchTo(Tab tab) {
        unfocus();
        if(active!=tab && active.page!=null) active.page.onPause();
        active=tab;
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
        if(tabs.isEmpty()) open();
        else if(tab==active) switchTo(tabs.get(Math.min(i,tabs.size()-1)));
        else tabsView();
    }
    private void home() {
        if(active.url.isEmpty()) { unfocus();return; }
        for(Tab t:tabs) if(t.url.isEmpty()) { switchTo(t);return; }
        open();
    }
    private void display() {
        tabsView();
        content.removeAllViews();
        address.setText(active.url);
        if(active.page!=null && !active.failed) {
            content.addView(active.page,FILL,FILL);
        } else {
            LinearLayout home=row(true);
            GradientDrawable bg=new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
                new int[]{0xff212328,INK});
            bg.setGradientType(GradientDrawable.RADIAL_GRADIENT);
            bg.setGradientRadius(dp(300));
            home.setBackground(bg);
            ImageView mark=new ImageView(this);
            mark.setImageResource(R.drawable.mark);
            home.addView(mark,dp(84),dp(84));
            TextView word=text("VANTA",32,WHITE);
            word.setTypeface(Typeface.DEFAULT_BOLD);
            word.setLetterSpacing(.18f);
            home.addView(word,WRAP,dp(64));
            TextView subtitle=text(active.failed?tr("Page unavailable","Страница недоступна"):"PHANTOM",12,FAINT);
            if(!active.failed)subtitle.setLetterSpacing(.34f);
            home.addView(subtitle,WRAP,dp(28));
            TextView action=text(active.failed?tr("Try again","Повторить"):tr("Search the web","Начать поиск"),16,MINT);
            action.setBackground(pill(0xff103d39,12));
            action.setPadding(dp(18),0,dp(18),0);
            action.setOnClickListener(v->{if(active.failed) visit(active.url);else focusAddress();});
            LinearLayout.LayoutParams button=new LinearLayout.LayoutParams(WRAP,dp(48));
            button.topMargin=dp(16);
            home.addView(action,button);
            content.addView(home,FILL,FILL);
        }
        sync();
    }
    private void sync() {
        WebView w=active.page;
        if(!address.hasFocus() && !address.getText().toString().equals(active.url))
            address.setText(active.url);
        enabled(back,w!=null && w.canGoBack());
        enabled(next,w!=null && w.canGoForward());
        enabled(star,w!=null);
        star.setImageResource(marks.contains(active.url)?R.drawable.saved:R.drawable.star);
        star.setColorFilter(marks.contains(active.url)?MINT:WHITE);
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
        } else s="https://duckduckgo.com/?q="+Uri.encode(s);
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
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setSupportMultipleWindows(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r) {
                return r.isForMainFrame() && !allowed(r.getUrl().toString());
            }
            @Override public void onPageStarted(WebView w,String url,Bitmap favicon) {
                if(w!=tab.page || !allowed(url)) return;
                tab.url=url;
                tab.failed=false;
                tab.loading=true;
                tab.title="";
                tab.caption.setText(caption(tab));
                if(active==tab) sync();
            }
            @Override public void onPageFinished(WebView w,String url) {
                if(w!=tab.page) return;
                tab.loading=false;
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
                tab.caption.setText(caption(tab));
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
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        if(active!=null && active.page!=null) active.page.onResume();
    }
    @Override protected void onDestroy() {
        for(Tab tab:tabs) dispose(tab);
        super.onDestroy();
    }
}
