package com.abqari.ai.review;

import android.app.Activity;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.pdf.PdfRenderer;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.util.Xml;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import org.json.JSONArray;
import org.json.JSONObject;
import org.xmlpull.v1.XmlPullParser;
import java.io.*;
import java.nio.ByteBuffer;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.ZipFile;
import java.util.zip.ZipEntry;

/** SAF-only picker. Local conversion; no storage permission and no network access. */
final class AttachmentBridge {
 private static final int PICK=9201, MAX_FILE=8*1024*1024, MAX_TEXT=12000, MAX_JPEG=450000, CHUNK=16000;
 private final Activity activity;
 private final WebView web;
 private final String home;
 private final ExecutorService io=Executors.newSingleThreadExecutor();
 private volatile boolean closed;
 private int token;
 AttachmentBridge(Activity a,WebView w,String h){activity=a;web=w;home=h;}
 private boolean trusted(){return !closed&&home.equals(web.getUrl());}
 private void event(int t,String state,String detail){
  if(trusted())web.evaluateJavascript("window.abqAttachmentEvent&&window.abqAttachmentEvent("+t+","+JSONObject.quote(state)+","+JSONObject.quote(detail)+")",null);
 }
 @JavascriptInterface public void pick(int t){
  activity.runOnUiThread(()->{
   if(!trusted()||t<=0)return;
   if(token!=0){event(t,"error","انتظر انتهاء اختيار الملف السابق.");return;}
   token=t;
   Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
   intent.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"image/jpeg","image/png","image/webp","application/pdf","text/plain","text/csv","application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
   intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
   try{activity.startActivityForResult(intent,PICK);}catch(Exception e){finish(t,"error","تعذر فتح مدير الملفات.");}
  });
 }
 private void finish(int t,String state,String detail){if(token==t)token=0;event(t,state,detail);}
 boolean onResult(int req,int result,Intent data){
  if(req!=PICK)return false;
  final int t=token;if(closed||t==0)return true;
  if(result!=Activity.RESULT_OK||data==null||data.getData()==null){finish(t,"cancel","");return true;}
  final Uri uri=data.getData();
  if(!"content".equals(uri.getScheme())){finish(t,"error","مسار الملف غير صالح.");return true;}
  event(t,"loading","");
  io.execute(()->{
   File tmp=null;
   try{
    String name="مرفق",mime=activity.getContentResolver().getType(uri);
    try(Cursor c=activity.getContentResolver().query(uri,new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE},null,null,null)){
     if(c!=null&&c.moveToFirst()){
      if(!c.isNull(0))name=c.getString(0);
      if(!c.isNull(1)&&c.getLong(1)>MAX_FILE)throw new IOException("حجم الملف يتجاوز 8 ميغابايت.");
     }
    }
    name=name.replaceAll("[\\p{Cntrl}\\p{Cf}]","").trim();if(name.length()>120)name=name.substring(0,120);
    String lower=name.toLowerCase(Locale.ROOT);
    tmp=File.createTempFile("abq-attachment-",".tmp",activity.getCacheDir());
    try(InputStream in=activity.getContentResolver().openInputStream(uri);OutputStream out=new FileOutputStream(tmp)){
     if(in==null)throw new IOException("تعذر قراءة الملف.");
     copyBounded(in,out,MAX_FILE);
    }
    JSONObject payload=new JSONObject().put("name",name);
    if("application/pdf".equals(mime)||lower.endsWith(".pdf")){
     JSONArray images=new JSONArray();
     try(ParcelFileDescriptor fd=ParcelFileDescriptor.open(tmp,ParcelFileDescriptor.MODE_READ_ONLY);PdfRenderer renderer=new PdfRenderer(fd)){
      int pages=renderer.getPageCount();if(pages<1||pages>10000)throw new IOException("ملف PDF غير صالح.");
      for(int i=0;i<Math.min(3,pages);i++){
       try(PdfRenderer.Page page=renderer.openPage(i)){
        float scale=Math.min(1600f/page.getWidth(),1600f/page.getHeight());
        Bitmap bitmap=Bitmap.createBitmap(Math.max(1,Math.round(page.getWidth()*scale)),Math.max(1,Math.round(page.getHeight()*scale)),Bitmap.Config.ARGB_8888);
        try{bitmap.eraseColor(Color.WHITE);page.render(bitmap,null,null,PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);images.put(jpeg(bitmap));}finally{bitmap.recycle();}
       }
      }
      payload.put("kind","pdf").put("pages",pages).put("images",images);
     }
    }else if("application/vnd.openxmlformats-officedocument.wordprocessingml.document".equals(mime)||lower.endsWith(".docx")){
     payload.put("kind","text").put("text",docx(tmp));
    }else if("text/plain".equals(mime)||"text/csv".equals(mime)||lower.endsWith(".txt")||lower.endsWith(".csv")){
     try(InputStream in=new FileInputStream(tmp);ByteArrayOutputStream bytes=new ByteArrayOutputStream()){
      copyBounded(in,bytes,MAX_TEXT*4+3);
      String text=StandardCharsets.UTF_8.newDecoder().onMalformedInput(CodingErrorAction.REPORT).onUnmappableCharacter(CodingErrorAction.REPORT).decode(ByteBuffer.wrap(bytes.toByteArray())).toString();
      if(text.startsWith("\uFEFF"))text=text.substring(1);
      payload.put("kind","text").put("text",checkedText(text));
     }
    }else if("image/jpeg".equals(mime)||"image/png".equals(mime)||"image/webp".equals(mime)||lower.matches(".*\\.(jpg|jpeg|png|webp)$")){
     BitmapFactory.Options options=new BitmapFactory.Options();options.inJustDecodeBounds=true;
     BitmapFactory.decodeFile(tmp.getPath(),options);
     if(options.outWidth<1||options.outHeight<1||!java.util.Arrays.asList("image/jpeg","image/png","image/webp").contains(options.outMimeType))throw new IOException("الصورة غير صالحة.");
     options.inJustDecodeBounds=false;options.inSampleSize=1;
     while(Math.max(options.outWidth,options.outHeight)/options.inSampleSize>1600)options.inSampleSize*=2;
     Bitmap decoded=BitmapFactory.decodeFile(tmp.getPath(),options);if(decoded==null)throw new IOException("تعذر فتح الصورة.");
     try{
      Bitmap white=Bitmap.createBitmap(decoded.getWidth(),decoded.getHeight(),Bitmap.Config.ARGB_8888);
      try{new Canvas(white).drawColor(Color.WHITE);new Canvas(white).drawBitmap(decoded,0,0,null);payload.put("kind","image").put("images",new JSONArray().put(jpeg(white)));}finally{white.recycle();}
     }finally{decoded.recycle();}
    }else throw new IOException("الصيغة غير مدعومة. اختر صورة أو PDF أو DOCX أو TXT/CSV.");
    final String json=payload.toString();
    activity.runOnUiThread(()->{
     if(!trusted()||token!=t)return;
     event(t,"begin","");
     for(int i=0;i<json.length();){
      int end=Math.min(json.length(),i+CHUNK);
      if(end<json.length()&&Character.isHighSurrogate(json.charAt(end-1)))end--;
      event(t,"part",json.substring(i,end));i=end;
     }
     finish(t,"ready","");
    });
   }catch(Exception e){activity.runOnUiThread(()->finish(t,"error",e instanceof IOException&&e.getMessage()!=null&&e.getMessage().matches("^[\\p{Script=Arabic}].*")?e.getMessage():"تعذر فتح الملف. قد يكون محميًا أو غير مدعوم."));}
   finally{if(tmp!=null)tmp.delete();}
  });
  return true;
 }
 private static void copyBounded(InputStream in,OutputStream out,int max)throws IOException{
  byte[] buffer=new byte[8192];int len,total=0;while((len=in.read(buffer))!=-1){total+=len;if(total>max)throw new IOException("حجم الملف أكبر من الحد المسموح.");out.write(buffer,0,len);}
 }
 private static String checkedText(String text)throws IOException{
  if(text.trim().isEmpty()||text.indexOf(0)>=0)throw new IOException("لا يوجد نص قابل للقراءة.");
  if(text.length()>MAX_TEXT)throw new IOException("الوثيقة النصية تتجاوز 12000 حرف. قسّمها إلى ملفات أصغر.");
  return text;
 }
 private static String docx(File file)throws Exception{
  try(ZipFile zip=new ZipFile(file)){
   ZipEntry entry=zip.getEntry("word/document.xml");
   if(entry==null||entry.getSize()>1000000)throw new IOException("وثيقة Word كبيرة أو غير صالحة.");
   try(InputStream in=zip.getInputStream(entry);ByteArrayOutputStream xml=new ByteArrayOutputStream()){
    copyBounded(in,xml,1000000);
    XmlPullParser parser=Xml.newPullParser();
    parser.setFeature(XmlPullParser.FEATURE_PROCESS_NAMESPACES,true);
    parser.setFeature(XmlPullParser.FEATURE_PROCESS_DOCDECL,false);
    parser.setInput(new ByteArrayInputStream(xml.toByteArray()),null);
    StringBuilder text=new StringBuilder();
    for(int e=parser.getEventType();e!=XmlPullParser.END_DOCUMENT;e=parser.nextToken()){
     if(e==XmlPullParser.DOCDECL)throw new IOException("وثيقة غير مدعومة.");
     if(e==XmlPullParser.START_TAG&&"t".equals(parser.getName())&&"http://schemas.openxmlformats.org/wordprocessingml/2006/main".equals(parser.getNamespace()))text.append(parser.nextText());
     if(e==XmlPullParser.END_TAG&&"p".equals(parser.getName()))text.append('\n');
     if(text.length()>MAX_TEXT)throw new IOException("الوثيقة النصية تتجاوز 12000 حرف.");
    }
    return checkedText(text.toString());
   }
  }
 }
 private static String jpeg(Bitmap bitmap)throws IOException{
  for(int q=85;q>=35;q-=10){
   ByteArrayOutputStream out=new ByteArrayOutputStream();if(!bitmap.compress(Bitmap.CompressFormat.JPEG,q,out))break;
   if(out.size()<=MAX_JPEG)return Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP);
  }
  throw new IOException("الصورة كبيرة جدًا. اختر صورة أصغر.");
 }
 void close(){closed=true;token=0;io.shutdownNow();}
}
