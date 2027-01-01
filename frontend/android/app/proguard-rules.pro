# Keep Moodtracer Capacitor plugin and its @PluginMethod entrypoints invoked via reflection.
-keepattributes *Annotation*
-keep class com.moodtracer.app.** { *; }
-keepclassmembers class * extends com.getcapacitor.Plugin {
    @com.getcapacitor.PluginMethod <methods>;
}
