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
import android.speech.SpeechRecognizer;
import android.speech.RecognitionListener;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import java.util.Locale;
import java.util.Set;
import android.speech.tts.Voice;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
public class MainActivity extends Activity {
 private static final String HOME="https://appassets.androidplatform.net/assets/abqari-7-1-display-review.html";
 private WebView web;
 private int speechId=0;
 private SpeechRecognizer recognizer;
 private TextToSpeech tts;
 private boolean ttsReady=false;
 private int readingId=0;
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
  tts=new TextToSpeech(this,status->runOnUiThread(()->{
   if(destroyed||tts==null)return;
   ttsReady=status==TextToSpeech.SUCCESS;
   if(ttsReady){
    tts.setSpeechRate(.94f);
    tts.setOnUtteranceProgressListener(new UtteranceProgressListener(){
     @Override public void onStart(String id){readingEvent(id,"start");}
     @Override public void onDone(String id){readingEvent(id,"end");}
     @Override public void onError(String id){readingEvent(id,"error");}
    });
   }
   if(trustedPage())web.evaluateJavascript("window.abqariNativeVoicesChanged&&window.abqariNativeVoicesChanged()",null);
  }));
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
   if(speechId==id)finishSpeech("end","");
  });}
  @JavascriptInterface public void speak(int id,String text,String choice){runOnUiThread(()->{
   if(!trustedPage()||id<=0||text==null)return;
   if(speechId!=0)finishSpeech("end","");
   if(tts!=null)tts.stop();
   readingId=id;
   if(!ttsReady||tts==null){finishReading("error");return;}
   try{
    Voice selected=null;
    Set<Voice> voices=tts.getVoices();
    if(voices!=null){
     for(Voice v:voices)if("ar".equals(v.getLocale().getLanguage())&&v.getName().equals(choice)){selected=v;break;}
     if(selected==null)for(Voice v:voices)if("ar".equals(v.getLocale().getLanguage())&&!v.isNetworkConnectionRequired()){selected=v;break;}
     if(selected==null)for(Voice v:voices)if("ar".equals(v.getLocale().getLanguage())){selected=v;break;}
    }
    int status=selected!=null?tts.setVoice(selected):tts.setLanguage(new Locale("ar"));
    if(status<0){finishReading("error");return;}
    // Split at word boundaries, respecting the engine's maximum input size.
    int limit=Math.min(3000,TextToSpeech.getMaxSpeechInputLength());
    if(limit<32){finishReading("error");return;}
    int pos=0,part=0;
    while(pos<text.length()){
     int end=Math.min(text.length(),pos+limit);
     if(end<text.length()){int space=text.lastIndexOf(' ',end);if(space>pos)end=space;else if(Character.isHighSurrogate(text.charAt(end-1)))end--;}
     String chunk=text.substring(pos,end).trim();
     if(!chunk.isEmpty()&&tts.speak(chunk,part++==0?TextToSpeech.QUEUE_FLUSH:TextToSpeech.QUEUE_ADD,null,id+":"+(end==text.length()?"last":"part"))==TextToSpeech.ERROR){tts.stop();finishReading("error");return;}
     pos=end;
    }
    if(part==0)finishReading("end");
   }catch(Exception ex){finishReading("error");}
  });}
  @JavascriptInterface public void stopReading(){runOnUiThread(()->{readingId=0;if(tts!=null)tts.stop();});}
  @JavascriptInterface public void listVoices(){runOnUiThread(()->{
   JSONArray list=new JSONArray();
   if(ttsReady&&tts!=null)try{
    Set<Voice> voices=tts.getVoices();
    if(voices!=null)for(Voice v:voices)if("ar".equals(v.getLocale().getLanguage())){
     JSONObject row=new JSONObject();row.put("name",v.getName());row.put("lang",v.getLocale().toLanguageTag());row.put("voiceURI",v.getName());row.put("localService",!v.isNetworkConnectionRequired());list.put(row);
    }
   }catch(Exception ignored){}
   if(trustedPage())web.evaluateJavascript("window.abqariNativeVoiceList&&window.abqariNativeVoiceList("+list.toString()+")",null);
  });}
 }
 private void readingEvent(String utterance,String event){runOnUiThread(()->{
  if(readingId==0||utterance==null||!utterance.startsWith(readingId+":"))return;
  if("error".equals(event)){if(tts!=null)tts.stop();finishReading("error");}
  else if("end".equals(event)){if(utterance.endsWith(":last"))finishReading("end");}
  else if(trustedPage())web.evaluateJavascript("window.abqariNativeReadingEvent&&window.abqariNativeReadingEvent("+readingId+",'start')",null);
 });}
 private void finishReading(String event){
  int id=readingId;readingId=0;
  if(id!=0&&trustedPage())web.evaluateJavascript("window.abqariNativeReadingEvent&&window.abqariNativeReadingEvent("+id+","+JSONObject.quote(event)+")",null);
 }
 private void emitSpeech(int id,String event,String data){
  if(trustedPage())web.evaluateJavascript("window.abqariNativeSpeechEvent&&window.abqariNativeSpeechEvent("+id+","+JSONObject.quote(event)+","+JSONObject.quote(data)+")",null);
 }
 private void finishSpeech(String event,String data){
  int id=speechId;speechId=0;
  SpeechRecognizer old=recognizer;recognizer=null;
  if(old!=null){try{old.cancel();old.destroy();}catch(Exception ignored){}}
  if(id!=0)emitSpeech(id,event,data);
 }
 private void launchSpeech(){
  if(speechId==0||!trustedPage())return;
  if(!SpeechRecognizer.isRecognitionAvailable(this)){finishSpeech("error","unavailable");return;}
  int id=speechId;
  try{
   recognizer=SpeechRecognizer.createSpeechRecognizer(this);
   recognizer.setRecognitionListener(new RecognitionListener(){
    private boolean active(){return speechId==id&&recognizer!=null;}
    public void onReadyForSpeech(Bundle params){if(active())emitSpeech(id,"start","");}
    public void onBeginningOfSpeech(){}
    public void onRmsChanged(float rms){}
    public void onBufferReceived(byte[] buffer){}
    public void onEndOfSpeech(){}
    public void onError(int error){if(active())finishSpeech("error",error==SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS?"permission":error==SpeechRecognizer.ERROR_NO_MATCH||error==SpeechRecognizer.ERROR_SPEECH_TIMEOUT?"no_speech":"recognition_failed");}
    public void onResults(Bundle results){
     if(!active())return;
     ArrayList<String> values=results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
     if(values!=null&&!values.isEmpty()&&values.get(0)!=null&&!values.get(0).trim().isEmpty())finishSpeech("result",values.get(0));
     else finishSpeech("error","no_speech");
    }
    public void onPartialResults(Bundle results){}
    public void onEvent(int type,Bundle params){}
   });
   Intent intent=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
   intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
   intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE,"ar-TN");
   intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS,1);
   recognizer.startListening(intent);
   emitSpeech(id,"start","");
  }catch(Exception ex){finishSpeech("error","unavailable");}
 }
 @Override public void onRequestPermissionsResult(int requestCode,String[] permissions,int[] results){
  super.onRequestPermissionsResult(requestCode,permissions,results);
  if(requestCode==MIC_PERMISSION&&speechId!=0){
   if(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED)launchSpeech();
   else finishSpeech("error","permission");
  }
 }
 @Override protected void onStop(){if(speechId!=0)finishSpeech("end","");if(readingId!=0){if(tts!=null)tts.stop();finishReading("end");}super.onStop();}
 @Override public void onBackPressed(){if(web!=null&&web.canGoBack())web.goBack();else super.onBackPressed();}
 @Override protected void onDestroy(){destroyed=true;finishSpeech("end","");readingId=0;if(tts!=null){tts.stop();tts.shutdown();tts=null;}if(web!=null){web.removeJavascriptInterface("AbqariNativeVoice");web.destroy();}super.onDestroy();}
}
