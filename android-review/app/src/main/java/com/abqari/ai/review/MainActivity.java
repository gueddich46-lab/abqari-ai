package com.abqari.ai.review;
import android.app.Activity;
import android.os.Bundle;
import android.webkit.*;
import android.net.Uri;
import android.content.Intent;
import android.graphics.Color;
import android.widget.Toast;
import java.io.*;
import android.Manifest;
import android.content.pm.PackageManager;
import android.speech.RecognizerIntent;
import org.json.JSONObject;
import java.util.ArrayList;
public class MainActivity extends Activity {
 private static final String HOME="https://appassets.androidplatform.net/assets/abqari-7-1-display-review.html";
 private WebView web;
 private int speechId=0, speechRequest=0;
 private static final int MIC_PERMISSION=91;
 private boolean destroyed=false;
 @Override public void onCreate(Bundle b){
  super.onCreate(b);
  getWindow().setStatusBarColor(Color.rgb(8,13,32));
  getWindow().setNavigationBarColor(Color.rgb(8,13,32));
  web=new WebView(this);
  web.setBackgroundColor(Color.rgb(8,13,32));
  WebSettings s=web.getSettings();
  s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
  s.setAllowFileAccess(false); s.setAllowContentAccess(false);
  s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
  s.setSupportMultipleWindows(false);
  CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
  web.setWebViewClient(new WebViewClient(){
   @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
    Uri u=request.getUrl();
    if("appassets.androidplatform.net".equals(u.getHost())){
     if("https".equals(u.getScheme())&&"/assets/abqari-7-1-display-review.html".equals(u.getPath())){
      try{return new WebResourceResponse("text/html","UTF-8",getAssets().open("index.html"));}
      catch(IOException e){return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream("Asset unavailable".getBytes()));}
     }
     return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",null,new ByteArrayInputStream(new byte[0]));
    }
    // Only the configured experimental brain may receive network requests.
    if("https".equals(u.getScheme())&&"abqari-multi-80-test.gueddich46.workers.dev".equals(u.getHost()))return null;
    return new WebResourceResponse("text/plain","UTF-8",403,"Blocked",null,new ByteArrayInputStream(new byte[0]));
   }
   @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){
    Uri u=request.getUrl();
    if(HOME.equals(u.toString()))return false;
    if(request.isForMainFrame()&&request.hasGesture()&&"https".equals(u.getScheme())&&!"appassets.androidplatform.net".equals(u.getHost())){
     try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception e){Toast.makeText(MainActivity.this,"لا يوجد متصفح متاح",Toast.LENGTH_SHORT).show();}
    }
    return true;
   }
  });
  web.addJavascriptInterface(new VoiceBridge(),"AbqariNativeVoice");
  web.setWebChromeClient(new WebChromeClient());
  setContentView(web);web.loadUrl(HOME);
 }
 private boolean trustedPage(){return !destroyed&&web!=null&&HOME.equals(web.getUrl());}
 private final class VoiceBridge {
  @JavascriptInterface public void start(int id){runOnUiThread(()->{
   if(!trustedPage()||id<=0)return;
   if(speechId!=0){emitSpeech(id,"error","busy");return;}
   speechId=id;
   if(checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED)
    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},MIC_PERMISSION);
   else launchSpeech();
  });}
  @JavascriptInterface public void stop(int id){runOnUiThread(()->{
   if(speechId!=id)return;
   int request=speechRequest;finishSpeech("end","");
   if(request!=0)try{finishActivity(request);}catch(Exception ignored){}
  });}
 }
 private void emitSpeech(int id,String event,String data){
  if(trustedPage())web.evaluateJavascript("window.abqariNativeSpeechEvent&&window.abqariNativeSpeechEvent("+id+","+JSONObject.quote(event)+","+JSONObject.quote(data)+")",null);
 }
 private void finishSpeech(String event,String data){
  int id=speechId;speechId=0;speechRequest=0;if(id!=0)emitSpeech(id,event,data);
 }
 private void launchSpeech(){
  if(speechId==0||!trustedPage())return;
  Intent intent=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
  intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
  intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE,"ar-TN");
  intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS,1);
  intent.putExtra(RecognizerIntent.EXTRA_PROMPT,"تحدث إلى عبقري");
  speechRequest=1000+speechId%30000;
  try{startActivityForResult(intent,speechRequest);emitSpeech(speechId,"start","");}
  catch(Exception ex){finishSpeech("error","unavailable");}
 }
 @Override public void onRequestPermissionsResult(int requestCode,String[] permissions,int[] results){
  super.onRequestPermissionsResult(requestCode,permissions,results);
  if(requestCode==MIC_PERMISSION&&speechId!=0){
   if(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED)launchSpeech();
   else finishSpeech("error","permission");
  }
 }
 @Override protected void onActivityResult(int requestCode,int resultCode,Intent data){
  super.onActivityResult(requestCode,resultCode,data);
  if(requestCode!=speechRequest||speechId==0)return;
  if(resultCode==RESULT_OK&&data!=null){
   ArrayList<String> result=data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
   if(result!=null&&!result.isEmpty()&&result.get(0)!=null&&!result.get(0).trim().isEmpty()){
    finishSpeech("result",result.get(0));return;
   }
   finishSpeech("error","no_speech");
  }else finishSpeech("end","");
 }
 @Override public void onBackPressed(){if(web!=null&&web.canGoBack())web.goBack();else super.onBackPressed();}
 @Override protected void onDestroy(){destroyed=true;speechId=0;if(web!=null){web.removeJavascriptInterface("AbqariNativeVoice");web.destroy();}super.onDestroy();}
}
