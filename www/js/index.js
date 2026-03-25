
document.addEventListener('DOMContentLoaded', function() {
  // Initialize Firebase safely
  if (typeof firebase === 'undefined') {
    console.error("Firebase SDK not loaded! Check script tags.");
    return;
  }
});

// Import the functions you need from the SDKs you need
/*import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";*/
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional


const firebaseConfig = {
  apiKey: "AIzaSyBfVyAE_9lj2pQ09b-TsPpY3JCqhTMiFAI",
  authDomain: "incident-response-app-d33ff.firebaseapp.com",
  projectId: "incident-response-app-d33ff",
  storageBucket: "incident-response-app-d33ff.firebasestorage.app",
  messagingSenderId: "164186320411",
  appId: "1:164186320411:web:397c61832fb8247b6292be",
  measurementId: "G-JTQHXHSEYY"
};

let currentImageURI = null;

//Safe Firebase Initialization//

function initializeFirebase() {
  if (typeof firebase === "undefined") {
    console.error("Firebase SDK not loaded!");
    return false;
  }
  
  if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }
  return true;
}

// Initialize Firebase

firebase.initializeApp(firebaseConfig);

const auth = firebase.auth();
const db = firebase.firestore();







//this is for login//
function login() {
    let email = document.getElementById("email").value;
    let password = document.getElementById("password").value;

    auth.signInWithEmailAndPassword(email, password)
    .then(() => {
        alert("Login Successful!");
        window.location = "dashboard.html";
    })
    .catch(err => alert(err.message));
}


//this is for register//
function register() {
    let email = document.getElementById("email").value;
    let password = document.getElementById("password").value;

    auth.createUserWithEmailAndPassword(email, password)
    .then(() => {
        alert("Registered!");
        window.location = "dashboard.html";
    })
    .catch(err => alert(err.message));
}

//this is for adding//

let currentImageData = null;
let currentUser = null;

// CAMERA//
function takePicture() {

  // 🔥 If running in browser → fallback to file input
  if (!navigator.camera) {
    document.getElementById("fileInput").click();
    return;
  }

  const options = {
    quality: 80,
    destinationType: Camera.DestinationType.FILE_URI,
    sourceType: Camera.PictureSourceType.CAMERA,
    encodingType: Camera.EncodingType.JPEG,
    correctOrientation: true
  };

  navigator.camera.getPicture(
    function(imageURI) {
      currentImageURI = imageURI;

      const preview = document.getElementById("photoPreview");
      preview.src = imageURI;
      preview.style.display = "block";
    },
    function(error) {
      alert("Camera error: " + error);
    },
    options
  );
}

document.getElementById("fileInput").addEventListener("change", function(e) {
  const file = e.target.files[0];

  if (!file) return;

  currentImageURI = URL.createObjectURL(file);

  const preview = document.getElementById("photoPreview");
  preview.src = currentImageURI;
  preview.style.display = "block";
});



// Reverse Geocoding using OpenStreetMap Nominatim (free, no API key needed)
function getCurrentLocation() {
  if (!navigator.geolocation) {
    return alert("Geolocation not supported.");
  }

  navigator.geolocation.getCurrentPosition(
    function(position) {
      const lat = position.coords.latitude;
      const lng = position.coords.longitude;

      // Save raw coords internally (for future use if needed)
      window.currentLat = lat;
      window.currentLng = lng;

      // Get human-readable address
      const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`;

      fetch(url, {
        headers: { 'User-Agent': 'Incident-Response-App' }   // Nominatim requires this
      })
      .then(res => res.json())
      .then(data => {
        let address = "Unknown location";
        if (data && data.address) {
          const addr = data.address;
          address = [
            addr.road || addr.neighbourhood,
            addr.city || addr.town || addr.county,
            addr.state,
            addr.country
          ].filter(Boolean).join(", ");
        }

        document.getElementById("location").value = address;
        alert("Location captured: " + address);
      })
      .catch(err => {
        console.error(err);
        // Fallback to coordinates
        document.getElementById("location").value = `Lat: ${lat.toFixed(6)}, Lng: ${lng.toFixed(6)}`;
        alert("Could not get address. Using coordinates instead.");
      });
    },
    function(error) {
      alert("Location error: " + error.message);
    },
    { enableHighAccuracy: true, timeout: 15000 }
  );
}


// ====================== ADD INCIDENT ======================
function addIncident() {
  if (!initializeFirebase()) {
    return alert("Firebase not ready. Please refresh the page.");
  }

  const user = firebase.auth().currentUser;
  if (!user) {
    return alert("Please login first!");
  }

  const title = document.getElementById("title").value.trim();
  const description = document.getElementById("description").value.trim();
  const category = document.getElementById("category").value;
  const locationText = document.getElementById("location").value.trim();

  if (!title || !description) {
    return alert("Title and Description are required!");
  }

  // If user took a photo and saving to cloudinary //
   if (currentImageURI) {
    fetch(currentImageURI)
      .then(res => res.blob())
      .then(file => uploadToCloudinary(file))
      .then(imageUrl => {
        saveToFirestore(title, description, category, locationText, imageUrl, user.uid);
      })
      .catch(err => {
        console.error(err);
        alert("Upload failed: " + err.message);
      });

  } else {
    saveToFirestore(title, description, category, locationText, "", user.uid);
  }
}
      

// ====================== SAVE TO FIRESTORE ======================
function saveToFirestore(title, description, category, location, imageUrl, userId) {
  db.collection("incidents").add({
    title: title,
    description: description,
    category: category,
    location: location,
    image: imageUrl,
    userId: userId,
    createdAt: firebase.firestore.FieldValue.serverTimestamp()
  })
  .then(() => {
    alert("Incident submitted successfully!");

    // Clear the form
    document.getElementById("title").value = "";
    document.getElementById("description").value = "";
    document.getElementById("location").value = "";
    
    const preview = document.getElementById("photoPreview");
    if (preview) preview.style.display = "none";
    
    currentImageURI = null;

    // FIXED: Pass the current user object, not just userId
    const currentUser = firebase.auth().currentUser;
    if (currentUser) {
      loadMyPosts(currentUser);
    }
  })
  .catch(err => {
    console.error("Firestore error:", err);
    alert("Failed to save to database: " + (err.message || err));
  });
}


//Load Incident//

function loadIncidents() {
    db.collection("incidents")
    .orderBy("createdAt", "desc")
    .onSnapshot(snapshot => {
        let output = "";

        snapshot.forEach(doc => {
            let data = doc.data();

            output +=`
            <div>
                <h2>${data.title}</h2>
                <p>${data.description}</p>
                <img src="${data.image}" width="100" />
                <p>${data.location}</p>
            </div>
            `;
        });
        document.getElementById("feed").innerHTML = output;
    });
}
function filterByCategory() {
  const selected = document.getElementById("categoryFilter").value;
  loadIncidents(selected);   // reuse your existing loadIncidents
}

function loadIncidents(filterCategory = "") {
  let query = db.collection("incidents").orderBy("createdAt", "desc");

  if (filterCategory) {
    query = query.where("category", "==", filterCategory);
  }

  query.onSnapshot(snapshot => {
    let html = "";
    snapshot.forEach(doc => {
      const data = doc.data();
      html += `
        <div style="border:1px solid #ccc; margin:10px; padding:15px; border-radius:8px;">
          <h3>${data.title} <small>(${data.category})</small></h3>
          <p>${data.description}</p>
          ${data.image ? `<img src="${data.image}" width="220" style="max-width:100%; border-radius:5px;">` : ""}
          <p><strong>Location:</strong> ${data.location || 'N/A'}</p>
        </div>`;
    });
    document.getElementById("feed").innerHTML = html || "<p>No incidents found.</p>";
  });
}

//This is dashboard calling all post//

function initDashboard() {
    initializeFirebase();
    firebase.auth().onAuthStateChanged(user => {
    if (!user) {
        window.location = "index.html";
        return;
    }
    currentUser = user;
    loadMyPosts(user);
  });
}


//This is loading all post//

function loadMyPosts(user) {

  db.collection("incidents")
    .where("userId", "==", user.uid)
    .onSnapshot(snapshot => {
      let output = "";

      snapshot.forEach(doc => {
        let data = doc.data();

        output += `
          <div>
            <h3>${data.title}</h3>
            <button onclick="deleteIncident('${doc.id}')">Delete</button>
          </div>
        `;
      });

      document.getElementById("myPosts").innerHTML = output;
    });

}

//Delete Post//

function deleteIncident(docId) {
  if (!confirm("Are you sure you want to delete this incident?")) {
    return;
  }

  if (!initializeFirebase()) return;

  db.collection("incidents").doc(docId).delete()
    .then(() => {
      alert("Incident deleted successfully!");
      // Refresh my posts
      const currentUser = firebase.auth().currentUser;
      if (currentUser) loadMyPosts(currentUser);
    })
    .catch(err => {
      console.error(err);
      alert("Delete failed: " + err.message);
    });
}

// ====================== PUSH NOTIFICATIONS ======================
document.addEventListener("deviceready", function() {
  console.log("✅ Device Ready - Setting up Push Notifications");

  if (typeof FirebasePlugin !== "undefined") {

    // Get FCM Token (important for testing)
    FirebasePlugin.getToken(function(token) {
      console.log("🔑 Your FCM Token: " + token);
      // Optional: Show first part of token so you can copy it
      alert("FCM Token ready!\n\nFirst part: " + token.substring(0, 40) + "...\n\nCheck console for full token.");
    }, function(error) {
      console.error("Token error: " + error);
    });

    // Receive notifications when app is open or in background
    FirebasePlugin.onNotificationOpen(function(notification) {
      console.log("📬 New Notification Received:", notification);

      let title = notification.title || "New Incident";
      let body = notification.body || "Someone reported a new incident. Check the Feed!";

      alert(title + "\n\n" + body);
    }, function(error) {
      console.error("Notification error: " + error);
    });

  } else {
    console.warn("FirebasePlugin not found. Make sure the plugin is installed.");
  }
}, false);


//cloudinary code //

function uploadToCloudinary(file) {
  const cloudName = "dtgorrsvr";
  const uploadPreset = "Incident_Response";

  const url = `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`;

  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", uploadPreset);

  return fetch(url, {
    method: "POST",
    body: formData
  })
  .then(res => res.json())
  .then(data => {
    if (!data.secure_url) {
      throw new Error("Upload failed");
    }
    return data.secure_url;
  });
}