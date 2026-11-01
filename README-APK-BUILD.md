# 📱 GitHub Actions-এর মাধ্যমে Android APK বিল্ড করার নিয়ম

এই প্রোজেক্টে ইতিমধ্যেই **GitHub Actions Workflow** (`.github/workflows/build-apk.yml`) কনফিগার করা আছে। আপনার কম্পিউটারে Android Studio না থাকলেও GitHub-এর ক্লাউড সার্ভার সম্পূর্ণ বিনামূল্যে আপনার জন্য APK তৈরি করে দেবে।

---

## ১. GitHub-এ কোড আপলোড (Push) করার ধাপ

আপনার কম্পিউটারের টার্মিনালে প্রোজেক্ট ফোল্ডারে গিয়ে নিচের কমান্ডগুলো রান করুন:

```bash
# গিট ইনিশিয়ালাইজ করুন (যদি আগে না করা থাকে)
git init

# সব ফাইল অ্যাড করুন
git add .

# কমিট করুন
git commit -m "feat: setup zippo refill tracker with capacitor and apk workflow"

# ডিফল্ট ব্রাঞ্চ main সেট করুন
git branch -M main

# আপনার তৈরি করা GitHub রিপোজিটরির লিংক যুক্ত করুন
git remote add origin https://github.com/আপনার_ইউজারনেম/আপনার_রিপো_নাম.git

# কোড পুশ করুন
git push -u origin main
```

---

## ২. GitHub Actions-এ APK বিল্ড দেখা ও রান করা

১. আপনার GitHub রিপোজিটরি ওপেন করুন।
২. উপরের মেনু থেকে **Actions** ট্যাবে ক্লিক করুন।
৩. কোড পুশ করার সাথে সাথে **Build Android APK** নামের একটি Workflow স্বয়ংক্রিয়ভাবে চলতে শুরু করবে।
   - *টিপ:* আপনি চাইলে বাম পাশের মেনু থেকে **Build Android APK** সিলেক্ট করে ডানপাশে থাকা **"Run workflow"** বাটনে ক্লিক করেও যেকোনো সময় নতুন APK বিল্ড করতে পারেন।
৪. বিল্ড সম্পূর্ণ হতে আনুমানিক ৩ থেকে ৫ মিনিট সময় লাগে। বিল্ড শেষ হলে একটি সবুজ টিক চিহ্ন (✔ Success) দেখতে পাবেন।

---

## ৩. APK ডাউনলোড করার ধাপ

১. সম্পন্ন হওয়া Workflow Run-টির টাইটেলের ওপর ক্লিক করুন।
২. পেজের একদম নিচে স্ক্রোল করে **Artifacts** সেকশনে যান।
৩. সেখানে **`zippo-refill-tracker-debug-apk`** নামের একটি ডাউনলোড লিঙ্ক পাবেন।
৪. ওই লিঙ্কে ক্লিক করলেই জিপ ফাইল আকারে APK ডাউনলোড হয়ে যাবে।
৫. জিপটি Extract/Unzip করলেই পেয়ে যাবেন আপনার কাঙ্ক্ষিত **`app-debug.apk`**।

---

## ৪. ফোনে ইনস্টল করার নিয়ম

১. `app-debug.apk` ফাইলটি আপনার অ্যান্ড্রয়েড ফোনে নিন (USB কেবল, Google Drive, WhatsApp বা Telegram-এর মাধ্যমে)।
২. ফাইলটিতে ট্যাপ করুন।
৩. যদি প্রথমবারের মতো ইনস্টল করেন, ফোন থেকে **"Install unknown apps"** বা **"Allow from this source"** পারমিশনটি অন করে দিন।
৪. **Install** বাটনে চাপুন—আপনার **Zippo Refill Tracker** মোবাইল অ্যাপ সফলভাবে ফোনে ইনস্টল হয়ে যাবে!

---

## ⚙️ Workflow-এ যা যা স্বয়ংক্রিয়ভাবে ঘটে:
- **Node.js 22** ও প্যাকেজসমূহ ইনস্টল
- Vite ফ্রন্টএন্ড প্রোডাকশন বিল্ড (`npm run build`)
- Capacitor Android প্রজেক্ট সিঙ্ক (`npx cap sync android`)
- **Java 21 (Temurin)** এবং Gradle কনফিগারেশন
- Gradle দিয়ে Debug APK তৈরি (`./gradlew assembleDebug`)
- তৈরি হওয়া APK ফাইলটি GitHub Artifacts-এ আপলোড
