// ==========================================
// QUAKEROUTE
// EARTHQUAKE EVACUATION ROUTING SYSTEM
// ==========================================

// HTML ELEMENTS

const landmarkSelect = document.getElementById("landmark");

const resetButton = document.getElementById("resetRoute");
const locationButton = document.getElementById("useLocation");
const themeToggle = document.getElementById("themeToggle");

const resultElement = document.getElementById("result");
const routeInfo = document.getElementById("routeInfo");
const locationStatus = document.getElementById("locationStatus");
const centerStatus = document.getElementById("centerStatus");
const connectionStatus = document.getElementById("connectionStatus");

const distanceElement = document.getElementById("distance");
const routePathElement = document.getElementById("routePath");

let liveLocation = null;
let locationWatchId = null;
let liveLocationRouteTimer = null;
let selectedCenterId = null;

const CURRENT_LOCATION_ID = "current-location";

// Populate landmarks before map initialization so choices remain available
// if the Leaflet CDN or map tiles cannot be reached.
landmarkSelect.innerHTML = "";
landmarkSelect.add(
    new Option(
        "Choose a landmark (Pumili ng palatandaan)",
        ""
    )
);

LANDMARKS
    .filter(item =>
        item.lat !== null &&
        item.lng !== null &&
        Number.isFinite(item.lat) &&
        Number.isFinite(item.lng)
    )
    .forEach(item => {
        landmarkSelect.add(new Option(item.name, item.id));
    });

// MAP INITIALIZATION

if (typeof L === "undefined") {
    locationStatus.textContent =
        "The map library could not load. Check your internet connection; landmark selection is still available. (Hindi ma-load ang mapa. Suriin ang internet; available pa rin ang pagpili ng palatandaan.)";
    throw new Error("Leaflet could not be loaded.");
}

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
const locationLayer = L.layerGroup().addTo(map);

function applyTheme(theme, persist = false) {
    const isDark = theme === "dark";

    document.body.dataset.theme = isDark ? "dark" : "light";
    themeToggle.textContent = isDark
        ? "Light mode (Maliwanag)"
        : "Dark mode (Madilim)";
    themeToggle.setAttribute(
        "aria-label",
        isDark
            ? "Switch to light mode (lumipat sa light mode)"
            : "Switch to dark mode (lumipat sa dark mode)"
    );
    themeToggle.setAttribute("aria-pressed", String(isDark));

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
    "Choose a landmark (Pumili ng palatandaan)"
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
                    ? "Location verified (Na-verify ang lokasyon)"
                    : "Provisional location - verify (Pansamantalang lokasyon - kailangang beripikahin)"}
                ${item.approximateConnection
                    ? "<br>Approximate route connection (Tinatayang koneksyon ng ruta)"
                    : ""}`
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
                    ? "Designation verified (Na-verify ang pagkatalaga)"
                    : "Not confirmed as an official evacuation center (Hindi kumpirmadong opisyal na sentro ng paglikas)"}`
            )
            .addTo(markerLayer);

        });
}

drawMarkers();

// ==========================================
// BUTTON VALIDATION
// ==========================================

landmarkSelect.addEventListener(
    "change",
    function () {
        if (landmarkSelect.value && liveLocation) {
            stopLiveLocation();
            locationStatus.textContent =
                "Live location stopped. Using the selected landmark. (Itinigil ang live location. Gagamitin ang napiling palatandaan.)";
        }
        selectNearestCenterAndRoute();
    }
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

    // Add estimated connections for every valid pair that does not already
    // have a configured road. This makes all landmarks and centers reachable
    // from both landmark selection and live GPS.
    const routableNodes = allNodes().filter(hasCoordinates);

    for (let i = 0; i < routableNodes.length; i++) {
        for (let j = i + 1; j < routableNodes.length; j++) {
            const from = routableNodes[i];
            const to = routableNodes[j];

            const alreadyConnected =
                graph[from.id].some(edge => edge.node === to.id);

            if (alreadyConnected) {
                continue;
            }

            const distance = distanceBetween(from, to);

            if (!Number.isFinite(distance) || distance <= 0) {
                continue;
            }

            const weight =
                distance + (hazardAware ? HAZARD_PENALTY : 0);

            graph[from.id].push({
                node: to.id,
                weight,
                distance,
                approximate: true
            });

            graph[to.id].push({
                node: from.id,
                weight,
                distance,
                approximate: true
            });
        }
    }

    if (liveLocation) {
        graph[CURRENT_LOCATION_ID] = [];

        routableNodes
            .forEach(node => {
                const distance = distanceBetween(liveLocation, node);

                if (!Number.isFinite(distance) || distance <= 0) {
                    return;
                }

                graph[CURRENT_LOCATION_ID].push({
                    node: node.id,
                    weight: distance,
                    distance: distance,
                    approximate: true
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
            path[i + 1] === CURRENT_LOCATION_ID ||
            getNode(path[i])?.approximateConnection ||
            getNode(path[i + 1])?.approximateConnection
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
        throw new Error("Road geometry is unavailable offline (Hindi available offline ang hugis ng kalsada).");
    }

    const from = getNode(fromId);
    const to = getNode(toId);

    if (!from || !to) {
        throw new Error("Missing location coordinates (Kulang ang coordinates ng lokasyon).");
    }

    const url =
        "https://router.project-osrm.org/route/v1/driving/" +
        `${from.lng},${from.lat};${to.lng},${to.lat}` +
        "?overview=full&geometries=geojson&steps=false";

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error("Road service unavailable (Hindi available ang serbisyo ng kalsada).");
    }

    const data = await response.json();

    if (
        data.code !== "Ok" ||
        !data.routes ||
        !data.routes[0]
    ) {
        throw new Error("No road geometry available (Walang available na datos ng hugis ng kalsada).");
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

    if (fullGeometry.length) {
    L.circleMarker(fullGeometry[0], {
        radius: 10,
        color: "#ffffff",
        fillColor: "#16834a",
        fillOpacity: 1,
        weight: 3
    })
        .bindTooltip("START / SIMULA", {
            permanent: true,
            direction: "top"
        })
        .addTo(routeLayer);
}
    return usedFallback;
}

// ==========================================
// FIND EVACUATION ROUTE
// ==========================================

async function calculateRoute() {

        const start = liveLocation
            ? CURRENT_LOCATION_ID
            : landmarkSelect.value;
        const end = selectedCenterId;

        if (!start || !end) {
            return false;
        }

        routeLayer.clearLayers();

        routeInfo.hidden = true;

        resultElement.textContent =
            "Calculating route... (Kinakalkula ang ruta...)";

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
                    "No connected route found. Check your road network. (Walang konektadong ruta. Suriin ang datos ng mga kalsada.)";

                return false;
            }

            const usedFallback =
                await drawRoadFollowingRoute(result.path);

            const approximateConnections = result.path
                .slice(0, -1)
                .map((nodeId, index) => {
                    const nextId = result.path[index + 1];
                    const connection = graph[nodeId].find(
                        edge => edge.node === nextId
                    );

                    return connection?.approximate
                        ? {
                            from: getNode(nodeId),
                            to: getNode(nextId)
                        }
                        : null;
                })
                .filter(Boolean);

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
                ? "Offline route calculated from the saved demo network. Route lines are approximate and the street map is unavailable offline. (Kinuwenta offline gamit ang naka-save na demo network. Tantiya lamang ang mga guhit ng ruta at hindi available offline ang mapa ng kalsada.)"
                : usedFallback
                    ? "Route calculated. Some segments use straight-line fallback because road geometry was unavailable. (Nakalkula ang ruta. May mga bahaging tuwid na linya dahil walang datos ng hugis ng kalsada.)"
                    : "Route calculated using available road geometry. (Nakalkula ang ruta gamit ang available na datos ng mga kalsada.)";

            if (liveLocation) {
                const networkEntry = getNode(result.path[1]);
                resultElement.textContent =
                    `Using your live location. The route joins the mapped network near ${networkEntry.name}; the initial connection is approximate. (Gamit ang live location mo. Sumasama ang ruta sa nakamapang network malapit sa ${networkEntry.name}; tantiya lamang ang unang koneksyon.) ` +
                    resultElement.textContent;
            } else if (approximateConnections.length) {
                const connection = approximateConnections[0];
                resultElement.textContent =
                    `The connection from ${connection.from.name} to the existing route network near ${connection.to.name} is estimated. Verify this route before use. (Tantiya ang koneksyon mula ${connection.from.name} papunta sa kasalukuyang road network malapit sa ${connection.to.name}. Beripikahin muna ang ruta bago gamitin.) ` +
                    resultElement.textContent;
            }

            distanceElement.textContent =
                liveLocation || approximateConnections.length
                    ? `Approximate route distance: ${Math.round(distance).toLocaleString()} meters (Tinatayang distansya ng ruta: ${Math.round(distance).toLocaleString()} metro)`
                    : `Configured network distance: ${distance.toLocaleString()} meters (Distansya sa nakatalang network: ${distance.toLocaleString()} metro)`;

            routePathElement.textContent =
                `Route (Ruta): ${names.join(" → ")}`;

            routeInfo.hidden = false;

            const destination = getNode(end);

            if (
                destination &&
                !destination.verified
            ) {

                resultElement.textContent +=
                    " WARNING (BABALA): This destination is not confirmed as an officially designated evacuation center. (Hindi kumpirmadong opisyal na sentro ng paglikas ang destinasyong ito.)";

            }

        } catch (error) {

            console.error(error);

            resultElement.textContent =
                "Unable to calculate the route. Check your internet connection. (Hindi makalkula ang ruta. Suriin ang koneksyon mo sa internet.)";

            return false;

        }

        return true;
}

function findNearestCenter(start) {
    const startNode = getNode(start);
    if (!startNode || !hasCoordinates(startNode)) {
        return null;
    }

    let nearest = null;
    let nearestDistance = Infinity;

    CENTERS
        .filter(hasCoordinates)
        .forEach(center => {
            const distance = distanceBetween(startNode, center);

            if (distance < nearestDistance) {
                nearest = center;
                nearestDistance = distance;
            }
        });

    return nearest;
}

async function selectNearestCenterAndRoute() {
    const start = liveLocation
        ? CURRENT_LOCATION_ID
        : landmarkSelect.value;

    if (!start) {
        selectedCenterId = null;
        routeLayer.clearLayers();
        routeInfo.hidden = true;
        resultElement.textContent =
            "Use live location or select a landmark to get started. (Gamitin ang kasalukuyang lokasyon o pumili ng palatandaan para magsimula.)";
        centerStatus.textContent =
            "The nearest evacuation center will be selected automatically. (Awtomatikong pipiliin ang pinakamalapit na sentro ng paglikas.)";
        return;
    }

    const nearest = findNearestCenter(start);

    if (!nearest) {
        selectedCenterId = null;
        centerStatus.textContent =
            "No evacuation center is available. (Walang available na sentro ng paglikas.)";
        resultElement.textContent =
            "No evacuation center could be selected for this location. (Walang mapiling sentro ng paglikas para sa lokasyong ito.)";
        routeLayer.clearLayers();
        routeInfo.hidden = true;
        return;
    }

    selectedCenterId = nearest.id;
    centerStatus.textContent =
        `Nearest evacuation center: ${nearest.name} (Pinakamalapit na sentro ng paglikas: ${nearest.name})`;
    await calculateRoute();
}

// ==========================================
// LIVE LOCATION
// ==========================================

function stopLiveLocation() {
    if (liveLocationRouteTimer !== null) {
        clearTimeout(liveLocationRouteTimer);
        liveLocationRouteTimer = null;
    }

    if (locationWatchId !== null) {
        navigator.geolocation.clearWatch(locationWatchId);
        locationWatchId = null;
    }

    liveLocation = null;
    selectedCenterId = null;
    locationLayer.clearLayers();
    centerStatus.textContent =
        "The nearest evacuation center will be selected automatically. (Awtomatikong pipiliin ang pinakamalapit na sentro ng paglikas.)";
    locationButton.textContent =
        "Use My Live Location (Gamitin ang Kasalukuyan Kong Lokasyon)";

    if (!routeInfo.hidden) {
        routeLayer.clearLayers();
        routeInfo.hidden = true;
        resultElement.textContent =
            "Location source changed. Find the route again. (Nagbago ang pinanggalingang lokasyon. Hanapin muli ang ruta.)";
    }

}

function showLocationError(error) {
    const messages = {
        1: "Location permission was denied. Allow access in your browser settings or choose a landmark. (Hindi pinayagan ang paggamit ng lokasyon. Payagan ito sa settings ng browser o pumili ng palatandaan.)",
        2: "Your location is unavailable. Check your device's location settings or choose a landmark. (Hindi makuha ang lokasyon mo. Suriin ang location settings ng device o pumili ng palatandaan.)",
        3: "Getting your location timed out. Try again or choose a landmark. (Naubusan ng oras sa pagkuha ng lokasyon. Subukan muli o pumili ng palatandaan.)"
    };

    locationStatus.textContent = messages[error.code] ||
        "Unable to get your location. Choose a landmark instead. (Hindi makuha ang lokasyon mo. Pumili na lang ng palatandaan.)";
}

function updateLiveLocation(position) {
    liveLocation = {
        id: CURRENT_LOCATION_ID,
        name: "Your live location (Kasalukuyan mong lokasyon)",
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        accuracy: position.coords.accuracy
    };

    locationLayer.clearLayers();

    L.marker([liveLocation.lat, liveLocation.lng])
        .bindPopup("Your live location (Kasalukuyan mong lokasyon)")
        .addTo(locationLayer);

    L.circle([liveLocation.lat, liveLocation.lng], {
        radius: liveLocation.accuracy,
        color: "#16834a",
        fillColor: "#20a35a",
        fillOpacity: 0.12,
        weight: 1
    }).addTo(locationLayer);

    locationStatus.textContent =
        `Live location active (accuracy about ${Math.round(liveLocation.accuracy)} m). (Aktibo ang live location; tinatayang katumpakan: ${Math.round(liveLocation.accuracy)} metro.)`;
    map.setView([liveLocation.lat, liveLocation.lng], 17);

    if (!routeInfo.hidden) {
        routeLayer.clearLayers();
        routeInfo.hidden = true;
        resultElement.textContent =
            "Your location changed. Find the route again to use your latest position. (Nagbago ang lokasyon mo. Hanapin muli ang ruta para gamitin ang pinakabagong posisyon.)";
    }

    if (liveLocationRouteTimer !== null) {
        clearTimeout(liveLocationRouteTimer);
    }

    liveLocationRouteTimer = setTimeout(async () => {
        liveLocationRouteTimer = null;
        await selectNearestCenterAndRoute();
    }, 600);
}

locationButton.addEventListener("click", function () {
    if (locationWatchId !== null) {
        stopLiveLocation();
        locationStatus.textContent =
            "Live location stopped. Choose a landmark or enable live location again. (Itinigil ang live location. Pumili ng palatandaan o gamitin muli ang live location.)";
        return;
    }

    if (!navigator.geolocation) {
        locationStatus.textContent =
            "This browser does not support location access. Choose a landmark instead. (Hindi kayang gamitin ng browser na ito ang lokasyon. Pumili na lang ng palatandaan.)";
        return;
    }

    if (!window.isSecureContext) {
        locationStatus.textContent =
            "Location access requires HTTPS (or localhost). Open this site securely or choose a landmark. (Kailangan ng HTTPS o localhost para magamit ang lokasyon. Buksan ang secure na site o pumili ng palatandaan.)";
        return;
    }

    landmarkSelect.value = "";
    selectedCenterId = null;
    locationStatus.textContent =
        "Waiting for location permission and GPS... (Naghihintay ng pahintulot at GPS...)";
    locationButton.textContent =
        "Stop Live Location (Itigil ang Live Location)";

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
        stopLiveLocation();

        selectedCenterId = null;
        routeLayer.clearLayers();

        routeInfo.hidden = true;
        centerStatus.textContent =
            "The nearest evacuation center will be selected automatically. (Awtomatikong pipiliin ang pinakamalapit na sentro ng paglikas.)";

        resultElement.textContent =
            "Use live location or select a landmark to get started. (Gamitin ang kasalukuyang lokasyon o pumili ng palatandaan para magsimula.)";

        map.setView(
            [SCHOOL.lat, SCHOOL.lng],
            17
        );

    }
);

function updateConnectionStatus() {
    connectionStatus.textContent = navigator.onLine
        ? "Online. Open this app once while connected to save it for offline use. (May internet. Buksan ang app habang nakakonekta para ma-save at magamit offline.)"
        : "Offline. GPS and local route calculation are available from saved demo data; the street map needs internet. (Walang internet. Magagamit ang GPS at pagkalkula ng ruta mula sa naka-save na demo data; kailangan ng internet para sa mapa ng kalsada.)";
    connectionStatus.classList.toggle("offline", !navigator.onLine);
}

window.addEventListener("online", updateConnectionStatus);
window.addEventListener("offline", updateConnectionStatus);
updateConnectionStatus();

document
    .getElementById("hazardMode")
    .addEventListener("change", function () {
        if (liveLocation || landmarkSelect.value) {
            selectNearestCenterAndRoute();
        }
    });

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
                "Offline app setup failed. Check your connection and reload this page. (Hindi naihanda ang offline app. Suriin ang koneksyon at i-reload ang pahinang ito.)";
            connectionStatus.classList.add("offline");
        });
}
