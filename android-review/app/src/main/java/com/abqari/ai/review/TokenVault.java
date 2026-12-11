package com.abqari.ai.review;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.security.KeyStore;
import java.nio.charset.StandardCharsets;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import java.util.Arrays;

/** One installation's credential; never store plaintext in WebView storage or logs. */
final class TokenVault {
 private static final String ALIAS="abqari.connection.aes.v1";
 private final SharedPreferences prefs;
 TokenVault(Context context){prefs=context.getSharedPreferences("abqari.connection.v1",Context.MODE_PRIVATE);}
 private SecretKey key(boolean create)throws Exception{
  KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);
  if(ks.containsAlias(ALIAS))return (SecretKey)ks.getKey(ALIAS,null);
  if(!create)throw new IllegalStateException("Key unavailable");
  KeyGenerator kg=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
  kg.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
    .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
    .setKeySize(256).build());
  return kg.generateKey();
 }
 synchronized boolean save(String value){
  if(value==null)return false;value=value.trim();if(value.length()<24||value.length()>256)return false;
  try{
   Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key(true));
   byte[] iv=c.getIV();byte[] encrypted=c.doFinal(value.getBytes(StandardCharsets.UTF_8));
   byte[] data=new byte[iv.length+encrypted.length];System.arraycopy(iv,0,data,0,iv.length);System.arraycopy(encrypted,0,data,iv.length,encrypted.length);
   if(iv.length!=12)return false;
   return prefs.edit().putString("sealed",Base64.encodeToString(data,Base64.NO_WRAP)).commit();
  }catch(Exception e){return false;}
 }
 synchronized String load(){
  try{
   String encoded=prefs.getString("sealed",null);if(encoded==null)return "";
   byte[] data=Base64.decode(encoded,Base64.NO_WRAP);if(data.length<29||data.length>2048)return "";
   Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
   c.init(Cipher.DECRYPT_MODE,key(false),new GCMParameterSpec(128,Arrays.copyOfRange(data,0,12)));
   return new String(c.doFinal(Arrays.copyOfRange(data,12,data.length)),StandardCharsets.UTF_8);
  }catch(Exception e){return "";}
 }
 synchronized boolean clear(){return prefs.edit().remove("sealed").commit();}
}
