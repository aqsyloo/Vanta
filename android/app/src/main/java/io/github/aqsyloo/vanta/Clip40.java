package io.github.aqsyloo.vanta;

import java.util.regex.Pattern;

/** Only one user-selected text item, sent through an approved Link session. */
final class Clip40 {
    static final String HEADER="VANTA:C1:";
    private static final Pattern REJECT=Pattern.compile("[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F\\x7F\\u202A-\\u202E\\u2066-\\u2069]|\\p{Cs}|-----BEGIN [\\w ]*PRIVATE KEY|(?:gh[pousr]_|github_pat_|sk-)[a-zA-Z0-9_-]{16,}|(?:pass(?:word)?|пароль|secret|access_token|authorization|apikey|api_key|token|key|signature)\\s*[:=]|bearer\\s+\\S+|https?://[^\\s/]*@|vanta://pair|^\\s*(?:\\d[ -]?){4,8}\\s*$",Pattern.CASE_INSENSITIVE|Pattern.UNICODE_CASE);
    static boolean allowed(String value){
        return value!=null && value.length()<=4096 && !value.trim().isEmpty() && !REJECT.matcher(value).find();
    }
    static String encode(String text){return allowed(text)?HEADER+text:"";}
    static String decode(String packet){
        if(!packet.startsWith(HEADER))return "";
        String value=packet.substring(HEADER.length());
        return allowed(value)?value:"";
    }
}
