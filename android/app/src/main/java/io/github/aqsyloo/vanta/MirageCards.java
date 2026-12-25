package io.github.aqsyloo.vanta;

import android.animation.ValueAnimator;
import android.content.ClipData;
import android.graphics.Canvas;
import android.graphics.Path;
import android.graphics.RectF;
import android.view.*;
import android.view.animation.PathInterpolator;
import android.widget.GridView;
import android.widget.FrameLayout;

/**
 * One preview overlay per overview. Track the drag using the existing card only.
 * Never capture or reparent a WebView. Navigation is committed once, after release.
 */
final class MirageCards {
    private final FrameLayout stage;
    private final View destination;
    private final GridView grid;
    private final boolean motion,haptics;
    private final float density;
    private final int slop;
    private Zoom overlay;
    private ValueAnimator settle;
    private final PathInterpolator smooth = new PathInterpolator(.22f,.80f,.24f,1f);

    MirageCards(FrameLayout stage, View content, GridView grid, boolean motion,boolean haptics) {
        this.stage=stage;
        this.destination=content;
        this.grid=grid;
        this.motion=motion;
        this.haptics=haptics;
        density=stage.getResources().getDisplayMetrics().density;
        slop=ViewConfiguration.get(stage.getContext()).getScaledTouchSlop();
        stage.addOnLayoutChangeListener((v,l,t,r,b,ol,ot,or,ob)->{
            if (r-l!=or-ol || b-t!=ob-ot) reset();
        });
        stage.addOnAttachStateChangeListener(new View.OnAttachStateChangeListener() {
            public void onViewAttachedToWindow(View ignored) {}
            public void onViewDetachedFromWindow(View ignored) {reset();}
        });
    }

    private final class Zoom extends View {
        private final View item, preview, corner;
        private final RectF from, to;
        private final Path clip=new Path();
        float progress,shiftX,shiftY;
        private RectF bounds(View view) {
            int[] p=new int[2], q=new int[2];
            view.getLocationOnScreen(p);
            stage.getLocationOnScreen(q);
            return new RectF(p[0]-q[0],p[1]-q[1],p[0]-q[0]+view.getWidth(),p[1]-q[1]+view.getHeight());
        }
        Zoom(View item, View preview, View corner){
            super(stage.getContext());
            this.item=item;
            this.preview=preview;
            this.corner=corner;
            from=bounds(preview);
            to=bounds(destination);
            setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
            setElevation(16*density);
        }
        void track(float fraction){progress=fraction;invalidate();}
        void drag(float fraction,float dx,float dy,float anchorX,float anchorY){
            // Counter the expansion at the touch point, then converge on the final viewport.
            float ex=to.left-from.left+anchorX*(to.width()-from.width());
            float ey=to.top-from.top+anchorY*(to.height()-from.height());
            shiftX=Relay.follow(dx-ex*fraction,64*density,fraction);
            shiftY=Relay.follow(dy-ey*fraction,104*density,fraction);
            track(fraction);
        }
        @Override public void onDraw(Canvas canvas){
            if(preview.getWidth()==0 || preview.getHeight()==0)return;
            final float p=progress;
            float x=from.left+(to.left-from.left)*p+shiftX, y=from.top+(to.top-from.top)*p+shiftY;
            float w=from.width()+(to.width()-from.width())*p;
            float h=from.height()+(to.height()-from.height())*p;
            float r=(1-p)*17*density;
            canvas.drawColor((int)(220*p*p)<<24);
            int save=canvas.save();
            clip.rewind();
            clip.addRoundRect(x,y,x+w,y+h,r,r,Path.Direction.CW);
            canvas.clipPath(clip);
            canvas.translate(x,y);
            canvas.drawColor(0xff101217);
            float scale=Math.max(w/preview.getWidth(),h/preview.getHeight());
            canvas.translate((w-preview.getWidth()*scale)/2,0);
            canvas.scale(scale,scale);
            preview.draw(canvas);
            canvas.restoreToCount(save);
        }
    }

    void reset() {
        if(settle!=null){settle.cancel();settle=null;}
        if(overlay!=null){
            overlay.item.setAlpha(1);
            overlay.corner.setVisibility(View.VISIBLE);
            stage.removeView(overlay);overlay=null;
        }
    }
    private Zoom show(View item,View preview,View corner){
        if(overlay!=null && overlay.item==item)return overlay;
        reset();
        overlay=new Zoom(item,preview,corner);
        corner.setVisibility(View.INVISIBLE);
        stage.addView(overlay,-1,-1);
        item.setAlpha(0f);
        return overlay;
    }
    private void finish(boolean open,float speed,Runnable choose){
        if(overlay==null)return;
        final Zoom zoom=overlay;
        if(settle!=null)settle.cancel();
        float remaining=open?1-zoom.progress:zoom.progress;
        if(!motion||remaining<.002f){reset();if(open)choose.run();return;}
        float startX=zoom.shiftX,startY=zoom.shiftY;
        settle=ValueAnimator.ofFloat(zoom.progress,open?1:0);
        float scale=zoom.from.width()/Math.max(1f,zoom.to.width());
        float duration=open ? 170+160*Math.max(0,1-scale) : 170;
        settle.setDuration(Math.max(88,Math.round(duration*Math.sqrt(remaining)/(1+Math.min(.7f,Math.abs(speed)/2400)))));
        settle.setInterpolator(smooth);
        settle.addUpdateListener(a->{
            if(overlay!=zoom)return;
            if(!zoom.item.isAttachedToWindow()){reset();return;}
            zoom.shiftX=startX*(1-a.getAnimatedFraction());
            zoom.shiftY=startY*(1-a.getAnimatedFraction());
            zoom.track((float)a.getAnimatedValue());
            if(a.getAnimatedFraction()>=1f){
                settle=null;
                reset();
                if(open && stage.isAttachedToWindow())choose.run();
            }
        });
        settle.start();
    }

    void bind(View item,View preview,View corner,Runnable choose,Runnable remove,Runnable menu){
        item.setOnClickListener(v->{
            if(!motion||destination.getWidth()==0||destination.getHeight()==0){choose.run();return;}
            show(item,preview,corner);
            finish(true,0,choose);
        });
        item.setOnLongClickListener(v->{menu.run();return true;});
        item.setOnTouchListener(new View.OnTouchListener(){
            float startX,startY,initial,offset,travel,anchorX,anchorY;
            boolean horizontal,vertical,closing,held,canPull,scrolling,crossed;
            Mirage.ScreenMotion velocity;
            private void stop(){
                item.removeCallbacks(rearrange);
                velocity=null;
                if(item.getParent()!=null)item.getParent().requestDisallowInterceptTouchEvent(false);
            }
            final Runnable rearrange=()->{
                if(!horizontal&&!vertical&&!scrolling&&!closing && item.isAttachedToWindow()){
                    if(offset>=preview.getHeight())held=item.performLongClick();
                    else held=item.startDragAndDrop(ClipData.newPlainText("VANTA","tab"),
                        new View.DragShadowBuilder(item),item.getTag(),0);
                    if(held&&haptics)item.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS);
                }
            };
            public boolean onTouch(View v,MotionEvent event){
                int action=event.getActionMasked();
                if(closing)return true;
                if(action==MotionEvent.ACTION_DOWN){
                    if(settle!=null && overlay!=null && overlay.item==item){
                        settle.cancel();settle=null;
                        initial=overlay.progress;
                    }else{reset();initial=0;}
                    item.animate().cancel();item.setTranslationX(0);
                    if(overlay==null)item.setAlpha(1);
                    startX=event.getRawX();startY=event.getRawY();offset=event.getY();
                    held=horizontal=scrolling=false;vertical=initial>0;crossed=initial>=.38f;
                    anchorX=Mirage.progress(event.getX(),Math.max(1,preview.getWidth()));
                    anchorY=Mirage.progress(offset,Math.max(1,preview.getHeight()));
                    travel=Math.max(80*density,Math.min(preview.getHeight()*.57f,stage.getHeight()*.23f));
                    canPull=!grid.canScrollVertically(-1) || offset<=44*density;
                    stop();
                    velocity=new Mirage.ScreenMotion(startX,startY,event.getEventTime());
                    item.getParent().requestDisallowInterceptTouchEvent(true);
                    if(!vertical)item.postDelayed(rearrange,ViewConfiguration.getLongPressTimeout());
                    return true;
                }
                if(velocity==null)return true;
                velocity.sample(event.getRawX(),event.getRawY(),event.getEventTime());
                float dx=event.getRawX()-startX,dy=event.getRawY()-startY;
                if(action==MotionEvent.ACTION_MOVE){
                    if(held||scrolling)return true;
                    if(!horizontal&&!vertical && Math.max(Math.abs(dx),Math.abs(dy))>slop){
                        item.removeCallbacks(rearrange);
                        horizontal=Math.abs(dx)>Math.abs(dy)*1.3f;
                        vertical=!horizontal&&canPull&&dy>0;
                        if(!horizontal&&!vertical){
                            scrolling=true;item.getParent().requestDisallowInterceptTouchEvent(false);
                        }
                    }
                    boolean ready=horizontal?Math.abs(dx)>=item.getWidth()*.38f:vertical && initial*travel+dy>=travel*.38f;
                    if(haptics&&ready&&!crossed)item.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
                    crossed=ready;
                    if(horizontal){
                        item.setTranslationX(dx);
                        float p=Mirage.progress(Math.abs(dx),item.getWidth());
                        item.setAlpha(1-.93f*p*p);
                    }else if(vertical && motion)show(item,preview,corner).drag(Mirage.progress(initial*travel+dy,travel),dx,dy,anchorX,anchorY);
                    return true;
                }
                if(action==MotionEvent.ACTION_UP || action==MotionEvent.ACTION_CANCEL || action==MotionEvent.ACTION_POINTER_DOWN){
                    float vx=velocity.vx,vy=velocity.vy;
                    stop();
                    if(held||scrolling)return true;
                    boolean up=action==MotionEvent.ACTION_UP;
                    if(vertical){
                        boolean commit=up&&Mirage.commit(initial*travel+dy,travel,vy,density);
                        if(motion)finish(commit,vy/density,choose);
                        else if(commit)choose.run();
                    }else if(horizontal || up && Math.abs(dx)>slop){
                        // A busy device can coalesce a fast gesture into DOWN + UP.
                        boolean dismiss=up&&Mirage.dismiss(dx,dy,item.getWidth(),vx,density);
                        closing=dismiss;
                        if(!motion){
                            item.setTranslationX(0);item.setAlpha(1);
                            if(dismiss)remove.run();
                            return true;
                        }
                        item.animate().translationX(dismiss?Math.copySign(item.getWidth()*1.25f,dx):0)
                            .alpha(dismiss?0:1).setInterpolator(smooth).setDuration(motion?165:0)
                            .withEndAction(dismiss?remove:null).start();
                    }else if(up&&Math.max(Math.abs(dx),Math.abs(dy))<=slop)item.performClick();
                    return true;
                }
                return true;
            }
        });
    }
}
