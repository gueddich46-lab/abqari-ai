package com.abqari.ai.review;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** User-selected, portable JSON backups. No background uploads or permissions. */
public final class LocalBackupBridge {
 private static final int SAVE=8201, OPEN=8202, MAX=3000000, CHUNK=16000;
 private final Activity activity;
 private final WebView web;
 private final String home;
 private final ExecutorService io=Executors.newSingleThreadExecutor();
 private StringBuilder draft;
 private String pending;
 private boolean busy;
 private volatile boolean closed;
 LocalBackupBridge(Activity a,WebView w,String home){activity=a;web=w;this.home=home;}

 @JavascriptInterface public synchronized boolean beginExport(){
  if(closed||busy||draft!=null)return false;
  draft=new StringBuilder();return true;
 }
 @JavascriptInterface public synchronized boolean appendExport(String chunk){
  if(closed||draft==null||chunk==null||chunk.length()>CHUNK||draft.length()+chunk.length()>MAX){draft=null;return false;}
  draft.append(chunk);return true;
 }
 @JavascriptInterface public synchronized void cancelExport(){draft=null;}
 @JavascriptInterface public void finishExport(){
  final String payload;
  synchronized(this){
   if(closed||busy||draft==null)return;
   payload=draft.toString();draft=null;busy=true;
  }
  activity.runOnUiThread(()->{
   if(!trusted()){complete("error","تعذر تجهيز النسخة.");return;}
   if(payload.isEmpty()||payload.getBytes(StandardCharsets.UTF_8).length>MAX){complete("error","حجم النسخة كبير جدًا.");return;}
   pending=payload;
   Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
     .setType("application/json").putExtra(Intent.EXTRA_TITLE,"ABQARI-BACKUP-"+System.currentTimeMillis()+".json");
   try{activity.startActivityForResult(intent,SAVE);}
   catch(Exception ignored){complete("error","تعذر فتح نافذة حفظ الملف.");}
  });
 }
 @JavascriptInterface public void pickImport(){
  synchronized(this){if(closed||busy||draft!=null)return;busy=true;}
  activity.runOnUiThread(()->{
   if(!trusted()){complete("error","تعذر فتح النسخة.");return;}
   Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
   try{activity.startActivityForResult(intent,OPEN);}
   catch(Exception ignored){complete("error","تعذر فتح مدير الملفات.");}
  });
 }
 private boolean trusted(){return !closed&&home.equals(web.getUrl());}
 private void event(String state,String text){
  if(trusted())web.evaluateJavascript("window.abqariBackupEvent&&window.abqariBackupEvent("+JSONObject.quote(state)+","+JSONObject.quote(text)+")",null);
 }
 private void complete(String state,String text){
  pending=null;
  synchronized(this){busy=false;draft=null;}
  event(state,text);
 }
 /** Called on the activity's main thread. */
 boolean onResult(int request,int result,Intent data){
  if(request!=SAVE&&request!=OPEN)return false;
  if(closed)return true;
  if(result!=Activity.RESULT_OK||data==null||data.getData()==null){complete("cancelled","");return true;}
  final Uri uri=data.getData();
  if(!"content".equals(uri.getScheme())){complete("error","مسار الملف غير صالح.");return true;}
  final String payload=pending;pending=null;
  io.execute(()->{
   try{
    if(request==SAVE){
     if(payload==null)throw new IllegalStateException();
     try(OutputStream out=activity.getContentResolver().openOutputStream(uri,"wt")){
      if(out==null)throw new IllegalStateException();
      out.write(payload.getBytes(StandardCharsets.UTF_8));out.flush();
     }
     activity.runOnUiThread(()->complete("saved",""));
    }else{
     final String raw;
     try(InputStream in=activity.getContentResolver().openInputStream(uri)){
      if(in==null)throw new IllegalStateException();
      ByteArrayOutputStream out=new ByteArrayOutputStream();
      byte[] buffer=new byte[8192];int n;
      while((n=in.read(buffer))!=-1){
       if(out.size()+n>MAX)throw new IllegalArgumentException();
       out.write(buffer,0,n);
      }
      raw=StandardCharsets.UTF_8.newDecoder().onMalformedInput(CodingErrorAction.REPORT)
       .onUnmappableCharacter(CodingErrorAction.REPORT).decode(ByteBuffer.wrap(out.toByteArray())).toString();
     }
     activity.runOnUiThread(()->{
      if(!trusted()){complete("error","تعذر فتح النسخة.");return;}
      event("import-start","");
      for(int offset=0;offset<raw.length();){
       int end=Math.min(raw.length(),offset+CHUNK);
       if(end<raw.length()&&Character.isHighSurrogate(raw.charAt(end-1)))end--;
       event("import-part",raw.substring(offset,end));offset=end;
      }
      complete("import-end","");
     });
    }
   }catch(Exception ignored){
    activity.runOnUiThread(()->complete("error","تعذر قراءة أو كتابة ملف النسخة الاحتياطية."));
   }
  });
  return true;
 }
 synchronized void close(){closed=true;draft=null;pending=null;io.shutdownNow();}
}
