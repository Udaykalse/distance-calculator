let map = L.map('map').setView([20.5937, 78.9629], 5);
let shareLinkGenerated = false;

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
}).addTo(map);

let pinA = null;
let pinB = null;
let line = null;
let routeControl = null;
let currentPin = 'A';

const pinAIcon = L.divIcon({
  className: 'pin-a',
  html: '<i class="fas fa-map-pin" style="color: white; font-size: 20px;"></i>',
  iconSize: [30, 30],
  iconAnchor: [15, 30],
});

const pinBIcon = L.divIcon({
  className: 'pin-b',
  html: '<i class="fas fa-map-pin" style="color: white; font-size: 20px;"></i>',
  iconSize: [30, 30],
  iconAnchor: [15, 30],
});

function initApp() {
  updatePinStatus();
  setupMapClickHandler();
  loadPathFromURL(); // Load path from URL if present
}

function setupMapClickHandler() {
  map.on('click', function(e) {
    placePin(e.latlng);
  });
}

function placePin(latlng) {
  if (currentPin === 'A') {
    if (pinA) {
      map.removeLayer(pinA);
    }
    
    pinA = L.marker(latlng, { icon: pinAIcon, draggable: true })
      .addTo(map)
      .bindPopup('Pin A (Drag to move)')
      .on('dragend', function() {
        updateCoordinates();
        calculateDistance();
      });
    
    currentPin = 'B';
    updatePinStatus();
    
  } else {
    if (pinB) {
      map.removeLayer(pinB);
    }
    
    pinB = L.marker(latlng, { icon: pinBIcon, draggable: true })
      .addTo(map)
      .bindPopup('Pin B (Drag to move)')
      .on('dragend', function() {
        updateCoordinates();
        calculateDistance();
      });
    
    currentPin = 'A';
    updatePinStatus();
  }
  
  updateCoordinates();
  
  if (pinA && pinB) {
    calculateDistance();
    enableCalculateButton();
    zoomToPins();
  }
}

function updateCoordinates() {
  if (pinA) {
    const latlng = pinA.getLatLng();
    document.getElementById('lat1').value = latlng.lat.toFixed(6);
    document.getElementById('lon1').value = latlng.lng.toFixed(6);
  }
  
  if (pinB) {
    const latlng = pinB.getLatLng();
    document.getElementById('lat2').value = latlng.lat.toFixed(6);
    document.getElementById('lon2').value = latlng.lng.toFixed(6);
  }
}

function updatePinStatus() {
  const statusElement = document.getElementById('pinStatus');
  const calculateBtn = document.getElementById('calculateBtn');
  const shareBtn = document.getElementById('shareBtn');
  
  if (!pinA) {
    statusElement.innerHTML = '<i class="fas fa-mouse-pointer"></i> Click on the map to place Pin A';
    statusElement.className = 'status-message';
    calculateBtn.disabled = true;
    shareBtn.disabled = true;
  } else if (!pinB) {
    statusElement.innerHTML = '<i class="fas fa-mouse-pointer"></i> Now click to place Pin B';
    statusElement.className = 'status-message';
    calculateBtn.disabled = true;
    shareBtn.disabled = true;
  } else {
    statusElement.innerHTML = '<i class="fas fa-check-circle"></i> Both pins placed! Drag to adjust positions';
    statusElement.className = 'status-message ready';
    calculateBtn.disabled = false;
    shareBtn.disabled = false;
  }
}

function enableCalculateButton() {
  document.getElementById('calculateBtn').disabled = false;
}

function calculateDistance() {
  if (!pinA || !pinB) {
    alert('Please place both pins on the map first');
    return;
  }

  const latlng1 = pinA.getLatLng();
  const latlng2 = pinB.getLatLng();

  const R = 6371; // Earth radius in km
  const dLat = (latlng2.lat - latlng1.lat) * Math.PI / 180;
  const dLon = (latlng2.lng - latlng1.lng) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(latlng1.lat * Math.PI / 180) *
            Math.cos(latlng2.lat * Math.PI / 180) *
            Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  const distance = R * c;

  updateDistanceUI(distance);
  
  updateMapWithLine();
  
  calculateDrivingInfo(latlng1.lat, latlng1.lng, latlng2.lat, latlng2.lng);
}

function updateDistanceUI(distance) {
  const distanceValue = document.querySelector('.distance-value');
  const straightDistance = document.getElementById('straightDistance');
  
  distanceValue.textContent = distance.toFixed(2);
  straightDistance.textContent = `${distance.toFixed(2)} km`;
}

function updateMapWithLine() {
  if (line) {
    map.removeLayer(line);
  }

  const latlng1 = pinA.getLatLng();
  const latlng2 = pinB.getLatLng();
  
  line = L.polyline([latlng1, latlng2], {
    color: 'blue',
    weight: 3,
    dashArray: '5, 10',
    opacity: 0.7
  }).addTo(map);
}

function calculateDrivingInfo(lat1, lon1, lat2, lon2) {
  const url = `https://router.project-osrm.org/route/v1/driving/${lon1},${lat1};${lon2},${lat2}?overview=false`;
  
  fetch(url)
    .then(response => response.json())
    .then(data => {
      if (data.code === 'Ok') {
        const route = data.routes[0];
        const drivingDistance = (route.distance / 1000).toFixed(2);
        const travelTime = formatTravelTime(route.duration);
        
        document.getElementById('drivingDistance').textContent = `${drivingDistance} km`;
        document.getElementById('travelTime').textContent = travelTime;
        
        addRouteToMap(lat1, lon1, lat2, lon2);
      } else {
        document.getElementById('drivingDistance').textContent = 'Not available';
        document.getElementById('travelTime').textContent = 'Not available';
      }
    })
    .catch(error => {
      console.error('Error fetching route:', error);
      document.getElementById('drivingDistance').textContent = 'Error';
      document.getElementById('travelTime').textContent = 'Error';
    });
}

function formatTravelTime(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  } else {
    return `${minutes} minutes`;
  }
}

function addRouteToMap(lat1, lon1, lat2, lon2) {
  if (routeControl) {
    map.removeControl(routeControl);
  }
  
  routeControl = L.Routing.control({
    waypoints: [
      L.latLng(lat1, lon1),
      L.latLng(lat2, lon2)
    ],
    routeWhileDragging: false,
    showAlternatives: false,
    lineOptions: {
      styles: [{color: '#4361ee', weight: 5, opacity: 0.7}]
    },
    createMarker: function() { return null; }
  }).addTo(map);
}

function clearPins() {
  if (pinA) {
    map.removeLayer(pinA);
    pinA = null;
  }
  
  if (pinB) {
    map.removeLayer(pinB);
    pinB = null;
  }
  
  if (line) {
    map.removeLayer(line);
    line = null;
  }
  
  if (routeControl) {
    map.removeControl(routeControl);
    routeControl = null;
  }
  
  document.getElementById('lat1').value = '';
  document.getElementById('lon1').value = '';
  document.getElementById('lat2').value = '';
  document.getElementById('lon2').value = '';
  
  document.querySelector('.distance-value').textContent = '--';
  document.getElementById('straightDistance').textContent = '-- km';
  document.getElementById('drivingDistance').textContent = '-- km';
  document.getElementById('travelTime').textContent = '--';
  
  currentPin = 'A';
  updatePinStatus();
  
  // Clear share link
  document.getElementById('shareLink').value = '';
  document.getElementById('copyBtn').disabled = true;
  document.getElementById('socialBtn').disabled = true;
}

function swapPins() {
  if (!pinA || !pinB) {
    alert('Please place both pins first');
    return;
  }
  
  const tempLatLng = pinA.getLatLng();
  pinA.setLatLng(pinB.getLatLng());
  pinB.setLatLng(tempLatLng);
  
  updateCoordinates();
  calculateDistance();
}

function zoomToPins() {
  if (pinA && pinB) {
    const group = new L.FeatureGroup([pinA, pinB]);
    map.fitBounds(group.getBounds(), { padding: [50, 50] });
  } else {
    alert('Please place both pins first');
  }
}

function centerMap() {
  map.setView([20.5937, 78.9629], 5);
}

// SHARE FUNCTIONS
function generateShareLink() {
  if (!pinA || !pinB) {
    showToast('Please place both pins first', 'error');
    return;
  }

  const latlng1 = pinA.getLatLng();
  const latlng2 = pinB.getLatLng();
  
  const mapCenter = map.getCenter();
  const mapZoom = map.getZoom();
  
  const shareData = {
    pinA: {
      lat: latlng1.lat,
      lng: latlng1.lng
    },
    pinB: {
      lat: latlng2.lat,
      lng: latlng2.lng
    },
    includeMapView: document.getElementById('includeMapView').checked,
    includeRoute: document.getElementById('includeRoute').checked
  };
  
  if (shareData.includeMapView) {
    shareData.mapView = {
      center: {
        lat: mapCenter.lat,
        lng: mapCenter.lng
      },
      zoom: mapZoom
    };
  }
  
  const encodedData = btoa(JSON.stringify(shareData));
  const baseUrl = window.location.href.split('?')[0];
  const shareUrl = `${baseUrl}?path=${encodedData}`;
  
  document.getElementById('shareLink').value = shareUrl;
  document.getElementById('copyBtn').disabled = false;
  document.getElementById('socialBtn').disabled = false;
  
  shareLinkGenerated = true;
  showToast('Share link generated successfully!', 'success');
}

function copyShareLink() {
  const shareLinkInput = document.getElementById('shareLink');
  
  if (!shareLinkInput.value) {
    showToast('Please generate a share link first', 'error');
    return;
  }
  
  shareLinkInput.select();
  shareLinkInput.setSelectionRange(0, 99999);
  
  try {
    navigator.clipboard.writeText(shareLinkInput.value).then(() => {
      const copyStatus = document.getElementById('copyStatus');
      copyStatus.textContent = 'Copied!';
      copyStatus.classList.add('show');
      
      showToast('Link copied to clipboard!', 'success');
      
      setTimeout(() => {
        copyStatus.classList.remove('show');
      }, 2000);
    });
  } catch (err) {
    document.execCommand('copy');
    showToast('Link copied to clipboard!', 'success');
  }
}

function shareToSocial() {
  const shareLink = document.getElementById('shareLink').value;
  
  if (!shareLink) {
    showToast('Please generate a share link first', 'error');
    return;
  }
  
  const distance = document.querySelector('.distance-value').textContent;
  const shareText = `Check out this path! Distance: ${distance} km - ${shareLink}`;
  
  if (navigator.share) {
    navigator.share({
      title: 'Distance Calculator Path',
      text: `Check out this path! Distance: ${distance} km`,
      url: shareLink
    })
    .then(() => showToast('Shared successfully!', 'success'))
    .catch(error => {
      console.log('Sharing failed:', error);
      copyShareLink();
    });
  } else {
    copyShareLink();
    showToast('Link copied! You can now paste it anywhere to share.', 'info');
  }
}

function loadPathFromURL() {
  const urlParams = new URLSearchParams(window.location.search);
  const pathData = urlParams.get('path');
  
  if (pathData) {
    try {
      const decodedData = JSON.parse(atob(pathData));
      
      clearPins();
      
      pinA = L.marker([decodedData.pinA.lat, decodedData.pinA.lng], { 
        icon: pinAIcon, 
        draggable: true 
      })
      .addTo(map)
      .on('dragend', function() {
        updateCoordinates();
        calculateDistance();
      });
      
      pinB = L.marker([decodedData.pinB.lat, decodedData.pinB.lng], { 
        icon: pinBIcon, 
        draggable: true 
      })
      .addTo(map)
      .on('dragend', function() {
        updateCoordinates();
        calculateDistance();
      });
      
      if (decodedData.includeMapView && decodedData.mapView) {
        map.setView(
          [decodedData.mapView.center.lat, decodedData.mapView.center.lng],
          decodedData.mapView.zoom
        );
      } else {
        zoomToPins();
      }
      
      updateCoordinates();
      calculateDistance();
      currentPin = 'A';
      updatePinStatus();
      
      showToast('Path loaded from URL!', 'success');
      
    } catch (error) {
      console.error('Error loading path from URL:', error);
      showToast('Error loading path from URL', 'error');
    }
  }
}

function showToast(message, type = 'info') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast ${type} show`;
  
  setTimeout(() => {
    toast.classList.remove('show');
  }, 3000);
}

document.addEventListener('DOMContentLoaded', function() {
  initApp();
  
  const shareLinkInput = document.getElementById('shareLink');
  shareLinkInput.addEventListener('click', function() {
    this.select();
  });
});