// ==========================================
// QUAKEROUTE
// EARTHQUAKE EVACUATION ROUTING SYSTEM
// ==========================================

function loadGoogleMaps() {
    if (!window.GOOGLE_MAPS_API_KEY) {
        return Promise.resolve(false);
    }

    return new Promise((resolve, reject) => {
        window.quakeRouteGoogleMapsReady = () => resolve(true);
        window.gm_authFailure = () => reject(
            new Error("Google Maps rejected the API key or referrer.")
        );

        const script = document.createElement("script");
        const url = new URL("https://maps.googleapis.com/maps/api/js");
        url.searchParams.set("key", window.GOOGLE_MAPS_API_KEY);
        url.searchParams.set("loading", "async");
        url.searchParams.set("callback", "quakeRouteGoogleMapsReady");
        script.src = url.toString();
        script.async = true;
        script.onerror = () => reject(
            new Error("Google Maps JavaScript API could not be loaded.")
        );
        document.head.appendChild(script);
    });
}

function createGoogleMapsAdapter() {
    let mapInstance;
    const darkMapStyles = [
        { elementType: "geometry", stylers: [{ color: "#242f3e" }] },
        { elementType: "labels.text.fill", stylers: [{ color: "#d3deea" }] },
        { elementType: "labels.text.stroke", stylers: [{ color: "#1b2836" }] },
        {
            featureType: "road",
            elementType: "geometry",
            stylers: [{ color: "#384b60" }]
        },
        {
            featureType: "water",
            elementType: "geometry",
            stylers: [{ color: "#142536" }]
        }
    ];

    function toLatLng([lat, lng]) {
        return { lat, lng };
    }

    function createLayerGroup() {
        const items = [];

        return {
            addTo() {
                return this;
            },
            add(item) {
                items.push(item);
            },
            clearLayers() {
                items.forEach(item => item.setMap(null));
                items.length = 0;
            }
        };
    }

    function createMarker(position, markerOptions = {}) {
        let popupContent = null;
        let marker;

        return {
            bindPopup(content) {
                popupContent = content;
                return this;
            },
            addTo(layer) {
                marker = new google.maps.Marker({
                    ...markerOptions,
                    map: mapInstance,
                    position: toLatLng(position)
                });

                if (popupContent !== null) {
                    const infoWindow = new google.maps.InfoWindow({
                        content: popupContent
                    });
                    marker.addListener("click", () => {
                        infoWindow.open({ map: mapInstance, anchor: marker });
                    });
                }

                layer.add(marker);
                return this;
            }
        };
    }

    return {
        map(elementId) {
            return {
                setTheme(theme) {
                    if (mapInstance) {
                        mapInstance.setOptions({
                            styles: theme === "dark" ? darkMapStyles : null
                        });
                    }
                },
                setView(center, zoom) {
                    if (!mapInstance) {
                        mapInstance = new google.maps.Map(
                            document.getElementById(elementId),
                            {
                                center: toLatLng(center),
                                zoom,
                                mapTypeControl: false,
                                streetViewControl: false,
                                fullscreenControl: true,
                                clickableIcons: false
                            }
                        );
                        this.instance = mapInstance;
                    } else {
                        mapInstance.setCenter(toLatLng(center));
                        mapInstance.setZoom(zoom);
                    }

                    return this;
                },
                fitBounds(coordinates, options = {}) {
                    const bounds = new google.maps.LatLngBounds();
                    coordinates.forEach(point => bounds.extend(toLatLng(point)));
                    const [top = 0, right = 0, bottom = 0, left = 0] =
                        Array.isArray(options.padding)
                            ? [
                                options.padding[0],
                                options.padding[1],
                                options.padding[0],
                                options.padding[1]
                            ]
                            : [];
                    mapInstance.fitBounds(bounds, { top, right, bottom, left });
                }
            };
        },
        tileLayer() {
            return {
                addTo() {
                    return this;
                }
            };
        },
        layerGroup: createLayerGroup,
        marker(position) {
            return createMarker(position);
        },
        circleMarker(position, options) {
            return createMarker(position, {
                icon: {
                    path: google.maps.SymbolPath.CIRCLE,
                    scale: options.radius,
                    fillColor: options.fillColor,
                    fillOpacity: options.fillOpacity,
                    strokeColor: options.color,
                    strokeWeight: options.weight
                }
            });
        },
        circle(position, options) {
            return {
                addTo(layer) {
                    const circle = new google.maps.Circle({
                        map: mapInstance,
                        center: toLatLng(position),
                        radius: options.radius,
                        strokeColor: options.color,
                        strokeOpacity: options.opacity ?? 0.8,
                        strokeWeight: options.weight,
                        fillColor: options.fillColor,
                        fillOpacity: options.fillOpacity
                    });
                    layer.add(circle);
                    return this;
                }
            };
        },
        polyline(path, options) {
            return {
                addTo(layer) {
                    const polyline = new google.maps.Polyline({
                        map: mapInstance,
                        path: path.map(toLatLng),
                        strokeColor: options.color,
                        strokeWeight: options.weight,
                        strokeOpacity: options.opacity
                    });
                    layer.add(polyline);
                    return this;
                }
            };
        }
    };
}

loadGoogleMaps()
    .catch(error => {
        console.error(error);
        return false;
    })
    .then(useGoogleMaps => {
        const L = useGoogleMaps
            ? createGoogleMapsAdapter()
            : window.L;

        if (!L) {
            throw new Error("No map provider is available.");
        }

        const mapProviderStatus =
            document.getElementById("mapProviderStatus");
        mapProviderStatus.textContent = useGoogleMaps
            ? "Google Maps is active. Evacuation route and hazard data still need local verification."
            : window.GOOGLE_MAPS_API_KEY
                ? "Google Maps could not load; showing OpenStreetMap. Check the API key, referrer restriction, and billing."
                : "Google Maps API key is not configured; showing OpenStreetMap for now.";

// MAP INITIALIZATION

const map = L.map("map").setView(
    [SCHOOL.lat, SCHOOL.lng],
    17
);

L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
        attribution: "&copy; OpenStreetMap contributors"
    }
).addTo(map);

const routeLayer = L.layerGroup().addTo(map);
const markerLayer = L.layerGroup().addTo(map);

// HTML ELEMENTS

const landmarkSelect = document.getElementById("landmark");
const centerSelect = document.getElementById("center");

const findButton = document.getElementById("findRoute");
const resetButton = document.getElementById("resetRoute");
const locationButton = document.getElementById("useLocation");
const themeToggle = document.getElementById("themeToggle");

const resultElement = document.getElementById("result");
const routeInfo = document.getElementById("routeInfo");
const locationStatus = document.getElementById("locationStatus");
const connectionStatus = document.getElementById("connectionStatus");

const distanceElement = document.getElementById("distance");
const routePathElement = document.getElementById("routePath");
const locationLayer = L.layerGroup().addTo(map);

let liveLocation = null;
let locationWatchId = null;

const CURRENT_LOCATION_ID = "current-location";

function applyTheme(theme, persist = false) {
    const isDark = theme === "dark";

    document.body.dataset.theme = isDark ? "dark" : "light";
    themeToggle.textContent = isDark ? "Light mode" : "Dark mode";
    themeToggle.setAttribute(
        "aria-label",
        `Switch to ${isDark ? "light" : "dark"} mode`
    );
    themeToggle.setAttribute("aria-pressed", String(isDark));

    if (typeof map.setTheme === "function") {
        map.setTheme(isDark ? "dark" : "light");
    }

    if (persist) {
        localStorage.setItem("quakeroute-theme", isDark ? "dark" : "light");
    }
}

applyTheme(localStorage.getItem("quakeroute-theme") || "light");

themeToggle.addEventListener("click", function () {
    const nextTheme =
        document.body.dataset.theme === "dark" ? "light" : "dark";

    applyTheme(nextTheme, true);
});

// ==========================================
// LOCATION VALIDATION
// ==========================================

function hasCoordinates(item) {
    return (
        item.lat !== null &&
        item.lng !== null &&
        Number.isFinite(item.lat) &&
        Number.isFinite(item.lng) &&
        Math.abs(item.lat) <= 90 &&
        Math.abs(item.lng) <= 180
    );
}

function allNodes() {
    return [...LANDMARKS, ...CENTERS];
}

function getNode(id) {
    if (id === CURRENT_LOCATION_ID) {
        return liveLocation;
    }

    return allNodes().find(item => item.id === id);
}

function distanceBetween(a, b) {
    const earthRadius = 6371000;
    const toRadians = degrees => degrees * Math.PI / 180;
    const latitudeDelta = toRadians(b.lat - a.lat);
    const longitudeDelta = toRadians(b.lng - a.lng);
    const latitudeA = toRadians(a.lat);
    const latitudeB = toRadians(b.lat);

    const value =
        Math.sin(latitudeDelta / 2) ** 2 +
        Math.cos(latitudeA) *
        Math.cos(latitudeB) *
        Math.sin(longitudeDelta / 2) ** 2;

    return 2 * earthRadius * Math.atan2(
        Math.sqrt(value),
        Math.sqrt(1 - value)
    );
}

// ==========================================
// DROPDOWN GENERATION
// ==========================================

function populateSelect(select, items, placeholder) {

    select.innerHTML = "";

    select.add(
        new Option(placeholder, "")
    );

    items
        .filter(hasCoordinates)
        .forEach(item => {

            select.add(
                new Option(item.name, item.id)
            );

        });
}

populateSelect(
    landmarkSelect,
    LANDMARKS,
    "Choose a landmark"
);

populateSelect(
    centerSelect,
    CENTERS,
    "Choose an evacuation center"
);

// ==========================================
// MAP MARKERS
// ==========================================

function drawMarkers() {

    markerLayer.clearLayers();

    // School reference point
    L.marker([
        SCHOOL.lat,
        SCHOOL.lng
    ])
    .bindPopup(SCHOOL.name)
    .addTo(markerLayer);

    // Landmark markers
    LANDMARKS
        .filter(hasCoordinates)
        .forEach(item => {

            L.circleMarker(
                [item.lat, item.lng],
                {
                    radius: 7,
                    color: "#16834a",
                    fillColor: "#20a35a",
                    fillOpacity: 0.9,
                    weight: 2
                }
            )
            .bindPopup(
                `<strong>${item.name}</strong><br>
                ${item.verified
                    ? "Location verified"
                    : "Provisional location - verify"}`
            )
            .addTo(markerLayer);

        });

    // Evacuation center markers
    CENTERS
        .filter(hasCoordinates)
        .forEach(item => {

            L.marker([
                item.lat,
                item.lng
            ])
            .bindPopup(
                `<strong>${item.name}</strong><br>
                ${item.verified
                    ? "Designation verified"
                    : "Not confirmed as an official evacuation center"}`
            )
            .addTo(markerLayer);

        });
}

drawMarkers();

// ==========================================
// BUTTON VALIDATION
// ==========================================

function updateButtonState() {

    findButton.disabled = !(
        (liveLocation || landmarkSelect.value) &&
        centerSelect.value
    );

}

landmarkSelect.addEventListener(
    "change",
    function () {
        if (landmarkSelect.value && liveLocation) {
            stopLiveLocation();
            locationStatus.textContent = "Live location stopped. Using the selected landmark.";
        }
        updateButtonState();
    }
);

centerSelect.addEventListener(
    "change",
    updateButtonState
);

// ==========================================
// BUILD GRAPH
// ==========================================

function buildGraph(hazardAware) {

    const graph = {};

    allNodes()
        .filter(hasCoordinates)
        .forEach(node => {

            graph[node.id] = [];

        });

    ROADS.forEach(road => {

        if (
            !graph[road.from] ||
            !graph[road.to]
        ) {
            return;
        }

        const distance = Number(road.distance);
        const hazard = Number(road.hazard);

        if (
            !Number.isFinite(distance) ||
            distance <= 0 ||
            !Number.isFinite(hazard) ||
            hazard < 0
        ) {
            return;
        }

        const weight = hazardAware
            ? distance + hazard * HAZARD_PENALTY
            : distance;

        graph[road.from].push({
            node: road.to,
            weight: weight,
            distance: distance
        });

        graph[road.to].push({
            node: road.from,
            weight: weight,
            distance: distance
        });

    });

    if (liveLocation) {
        graph[CURRENT_LOCATION_ID] = [];

        LANDMARKS
            .filter(hasCoordinates)
            .forEach(node => {
                const distance = distanceBetween(liveLocation, node);

                graph[CURRENT_LOCATION_ID].push({
                    node: node.id,
                    weight: distance,
                    distance: distance
                });
            });
    }

    return graph;
}

// ==========================================
// DIJKSTRA ALGORITHM
// ==========================================

function dijkstra(graph, start, end) {

    if (!graph[start] || !graph[end]) {
        return null;
    }

    const distances = {};
    const previous = {};
    const visited = new Set();

    Object.keys(graph).forEach(node => {

        distances[node] = Infinity;

    });

    distances[start] = 0;

    while (true) {

        let current = null;
        let minimum = Infinity;

        for (const node in distances) {

            if (
                !visited.has(node) &&
                distances[node] < minimum
            ) {

                minimum = distances[node];
                current = node;

            }

        }

        if (current === null) break;

        if (current === end) break;

        visited.add(current);

        graph[current].forEach(edge => {

            if (visited.has(edge.node)) {
                return;
            }

            const candidate =
                distances[current] + edge.weight;

            if (candidate < distances[edge.node]) {

                distances[edge.node] = candidate;
                previous[edge.node] = current;

            }

        });

    }

    if (!Number.isFinite(distances[end])) {
        return null;
    }

    const path = [];

    let current = end;

    while (current !== undefined) {

        path.unshift(current);

        if (current === start) {
            break;
        }

        current = previous[current];

    }

    if (path[0] !== start) {
        return null;
    }

    return {
        path: path,
        cost: distances[end]
    };
}

// ==========================================
// ROAD CONNECTION
// ==========================================

function findRoad(from, to) {

    return ROADS.find(road =>

        (
            road.from === from &&
            road.to === to
        ) ||
        (
            road.from === to &&
            road.to === from
        )

    );

}

// ==========================================
// DISTANCE CALCULATION
// ==========================================

function calculateDistance(path) {

    let total = 0;

    for (
        let i = 0;
        i < path.length - 1;
        i++
    ) {

        const road = findRoad(
            path[i],
            path[i + 1]
        );

        if (road) {
            total += Number(road.distance);
        } else if (
            path[i] === CURRENT_LOCATION_ID ||
            path[i + 1] === CURRENT_LOCATION_ID
        ) {
            total += distanceBetween(
                getNode(path[i]),
                getNode(path[i + 1])
            );
        }

    }

    return total;
}

// ==========================================
// GET ROAD GEOMETRY FROM OSRM
// ==========================================

async function fetchRoadGeometry(fromId, toId) {

    if (!navigator.onLine) {
        throw new Error("Road geometry is unavailable offline.");
    }

    const from = getNode(fromId);
    const to = getNode(toId);

    if (!from || !to) {
        throw new Error("Missing location coordinates.");
    }

    const url =
        "https://router.project-osrm.org/route/v1/driving/" +
        `${from.lng},${from.lat};${to.lng},${to.lat}` +
        "?overview=full&geometries=geojson&steps=false";

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error("Road service unavailable.");
    }

    const data = await response.json();

    if (
        data.code !== "Ok" ||
        !data.routes ||
        !data.routes[0]
    ) {
        throw new Error("No road geometry available.");
    }

    return data.routes[0].geometry.coordinates.map(
        ([lng, lat]) => [lat, lng]
    );
}

// ==========================================
// DRAW ROAD-FOLLOWING ROUTE
// ==========================================

async function drawRoadFollowingRoute(path) {

    const fullGeometry = [];

    let usedFallback = false;

    for (
        let i = 0;
        i < path.length - 1;
        i++
    ) {

        try {

            const segment = await fetchRoadGeometry(
                path[i],
                path[i + 1]
            );

            if (fullGeometry.length) {
                segment.shift();
            }

            fullGeometry.push(...segment);

        } catch (error) {

            usedFallback = true;

            const a = getNode(path[i]);
            const b = getNode(path[i + 1]);

            if (!fullGeometry.length) {
                fullGeometry.push([
                    a.lat,
                    a.lng
                ]);
            }

            fullGeometry.push([
                b.lat,
                b.lng
            ]);

        }

    }

    L.polyline(fullGeometry, {
        color: "#2367d1",
        weight: 6,
        opacity: 0.9
    }).addTo(routeLayer);

    return usedFallback;
}

// ==========================================
// FIND EVACUATION ROUTE
// ==========================================

findButton.addEventListener(
    "click",
    async function () {

        const start = liveLocation
            ? CURRENT_LOCATION_ID
            : landmarkSelect.value;
        const end = centerSelect.value;

        if (!start || !end) {
            return;
        }

        findButton.disabled = true;

        routeLayer.clearLayers();

        routeInfo.hidden = true;

        resultElement.textContent =
            "Calculating route...";

        try {

            const hazardAware =
                document.getElementById("hazardMode").checked;

            const graph = buildGraph(hazardAware);

            const result = dijkstra(
                graph,
                start,
                end
            );

            if (!result) {

                resultElement.textContent =
                    "No connected route found. Check your road network.";

                return;
            }

            const usedFallback =
                await drawRoadFollowingRoute(result.path);

            const routeCoordinates = result.path
                .map(getNode)
                .filter(Boolean)
                .map(node => [
                    node.lat,
                    node.lng
                ]);

            if (routeCoordinates.length) {

                map.fitBounds(
                    routeCoordinates,
                    {
                        padding: [30, 30]
                    }
                );

            }

            const distance =
                calculateDistance(result.path);

            const names = result.path.map(id => {

                const node = getNode(id);

                return node ? node.name : id;

            });

            resultElement.textContent = !navigator.onLine
                ? "Offline route calculated from the saved demo network. Route lines are approximate and the street map is unavailable offline."
                : usedFallback
                    ? "Route calculated. Some segments use straight-line fallback because road geometry was unavailable."
                    : "Route calculated using available road geometry.";

            if (liveLocation) {
                const networkEntry = getNode(result.path[1]);
                resultElement.textContent =
                    `Using your live location. The route joins the mapped network near ${networkEntry.name}; the initial connection is approximate. ` +
                    resultElement.textContent;
            }

            distanceElement.textContent =
                liveLocation
                    ? `Approximate route distance: ${Math.round(distance).toLocaleString()} meters`
                    : `Configured network distance: ${distance.toLocaleString()} meters`;

            routePathElement.textContent =
                `Route: ${names.join(" → ")}`;

            routeInfo.hidden = false;

            const destination = getNode(end);

            if (
                destination &&
                !destination.verified
            ) {

                resultElement.textContent +=
                    " WARNING: This destination is not confirmed as an officially designated evacuation center.";

            }

        } catch (error) {

            console.error(error);

            resultElement.textContent =
                "Unable to calculate the route. Check your internet connection.";

        } finally {

            updateButtonState();

        }

    }
);

// ==========================================
// LIVE LOCATION
// ==========================================

function stopLiveLocation() {
    if (locationWatchId !== null) {
        navigator.geolocation.clearWatch(locationWatchId);
        locationWatchId = null;
    }

    liveLocation = null;
    locationLayer.clearLayers();
    locationButton.textContent = "Use My Live Location";

    if (!routeInfo.hidden) {
        routeLayer.clearLayers();
        routeInfo.hidden = true;
        resultElement.textContent = "Location source changed. Find the route again.";
    }

    updateButtonState();
}

function showLocationError(error) {
    const messages = {
        1: "Location permission was denied. Allow access in your browser settings or choose a landmark.",
        2: "Your location is unavailable. Check your device's location settings or choose a landmark.",
        3: "Getting your location timed out. Try again or choose a landmark."
    };

    locationStatus.textContent = messages[error.code] ||
        "Unable to get your location. Choose a landmark instead.";
}

function updateLiveLocation(position) {
    liveLocation = {
        id: CURRENT_LOCATION_ID,
        name: "Your live location",
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        accuracy: position.coords.accuracy
    };

    locationLayer.clearLayers();

    L.marker([liveLocation.lat, liveLocation.lng])
        .bindPopup("Your live location")
        .addTo(locationLayer);

    L.circle([liveLocation.lat, liveLocation.lng], {
        radius: liveLocation.accuracy,
        color: "#16834a",
        fillColor: "#20a35a",
        fillOpacity: 0.12,
        weight: 1
    }).addTo(locationLayer);

    locationStatus.textContent =
        `Live location active (accuracy about ${Math.round(liveLocation.accuracy)} m).`;
    map.setView([liveLocation.lat, liveLocation.lng], 17);

    if (!routeInfo.hidden) {
        routeLayer.clearLayers();
        routeInfo.hidden = true;
        resultElement.textContent =
            "Your location changed. Find the route again to use your latest position.";
    }

    updateButtonState();
}

locationButton.addEventListener("click", function () {
    if (locationWatchId !== null) {
        stopLiveLocation();
        locationStatus.textContent = "Live location stopped. Choose a landmark or enable live location again.";
        return;
    }

    if (!navigator.geolocation) {
        locationStatus.textContent =
            "This browser does not support location access. Choose a landmark instead.";
        return;
    }

    if (!window.isSecureContext) {
        locationStatus.textContent =
            "Location access requires HTTPS (or localhost). Open this site securely or choose a landmark.";
        return;
    }

    landmarkSelect.value = "";
    updateButtonState();
    locationStatus.textContent = "Waiting for location permission and GPS...";
    locationButton.textContent = "Stop Live Location";

    locationWatchId = navigator.geolocation.watchPosition(
        updateLiveLocation,
        function (error) {
            showLocationError(error);
            stopLiveLocation();
        },
        {
            enableHighAccuracy: true,
            maximumAge: 5000,
            timeout: 15000
        }
    );
});

// ==========================================
// RESET ROUTE
// ==========================================

resetButton.addEventListener(
    "click",
    function () {

        landmarkSelect.value = "";
        centerSelect.value = "";
        stopLiveLocation();

        routeLayer.clearLayers();

        routeInfo.hidden = true;

        resultElement.textContent =
            "Use live location or select a landmark to get started.";

        map.setView(
            [SCHOOL.lat, SCHOOL.lng],
            17
        );

        updateButtonState();

    }
);

// INITIAL BUTTON STATE

updateButtonState();

function updateConnectionStatus() {
    connectionStatus.textContent = navigator.onLine
        ? "Online. Open this app once while connected to save it for offline use."
        : "Offline. GPS and local route calculation are available from saved demo data; the street map needs internet.";
    connectionStatus.classList.toggle("offline", !navigator.onLine);
}

window.addEventListener("online", updateConnectionStatus);
window.addEventListener("offline", updateConnectionStatus);
updateConnectionStatus();

const runningInAndroidApp =
    location.hostname === "appassets.androidplatform.net";

if (
    !runningInAndroidApp &&
    "serviceWorker" in navigator &&
    window.isSecureContext
) {
    navigator.serviceWorker
        .register("service-worker.js")
        .catch(error => {
            console.error("Unable to save QuakeRoute for offline use.", error);
            connectionStatus.textContent =
                "Offline app setup failed. Check your connection and reload this page.";
            connectionStatus.classList.add("offline");
        });
}
    })
    .catch(error => {
        console.error("QuakeRoute could not initialize its map.", error);
        const mapProviderStatus =
            document.getElementById("mapProviderStatus");
        mapProviderStatus.textContent =
            "The map could not be initialized. Reload the page or check your connection.";
    });
