adb root; sleep 3; adb wait-for-device
adb shell 'mkdir -p /data/local/tmp; chmod 777 /data/local/tmp; rm -f /data/local/tmp/haengt'
( for i in $(seq 400); do adb shell '[ -e /data/local/tmp/haengt ]' && break; sleep 1; done
  { adb shell 'top -b -n 1 -H -m 25'; adb shell 'dumpsys activity activities | grep -E "Resumed|state=|Hist|visible" | head -40'
    adb shell 'dumpsys window | grep -E "mCurrentFocus|mFocusedApp"'
    for p in $(adb shell 'ps -A -o PID,NAME | grep -E "sandboxed_process|powerliste" | awk "{print \$1}"'); do echo "== $p"; adb shell "cat /proc/$p/cmdline; cat /proc/$p/cgroup; cat /proc/$p/wchan; debuggerd -b $p" | head -150; done
    adb logcat -d | tail -250; } > diag.txt 2>&1 ) &
