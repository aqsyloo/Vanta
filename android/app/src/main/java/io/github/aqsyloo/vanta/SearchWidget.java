package io.github.aqsyloo.vanta;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

public final class SearchWidget extends AppWidgetProvider {
    static final String ACTION="io.github.aqsyloo.vanta.SEARCH";
    @Override public void onUpdate(Context ctx,AppWidgetManager manager,int[] ids){
        Intent intent=new Intent(ctx,BrowserActivity.class).setAction(ACTION);
        PendingIntent open=PendingIntent.getActivity(ctx,0,intent,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        RemoteViews view=new RemoteViews(ctx.getPackageName(),R.layout.search_widget);
        boolean ru="ru".equals(ctx.getResources().getConfiguration().getLocales().get(0).getLanguage());
        view.setTextViewText(R.id.search_text,ru?"Поиск в VANTA":"Search VANTA");
        view.setOnClickPendingIntent(R.id.search_text,open);
        for(int id:ids)manager.updateAppWidget(id,view);
    }
}
