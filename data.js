// ==========================================
// QUAKEROUTE - LOCATION DATABASE
// Barangay 185, Malaria, Caloocan City
// ==========================================

const SCHOOL = {
    lat: 14.769721,
    lng: 121.077330,
    name: "Manuel L. Quezon High School"
};

// ==========================================
// 10 LANDMARKS
// ==========================================

const LANDMARKS = [
    {
        id: "mlr road",
        name: "Malaria Road",
        lat: 14.770408,
        lng: 121.077255,
        verified: false
    },
    {
        id: "gate",
        name: "Camia Street",
        lat: 14.769902,
        lng: 121.076447,
        verified: false
    },
    {
        id: "canteen",
        name: "Landmark 3 - Verify Location (Suriin ang lokasyon)",
        lat: 14.769050,
        lng: 121.076350,
        verified: false
    },
    {
        id: "gym",
        name: "MLQHS ROAD",
        lat: 14.768839,
        lng: 121.077179,
        verified: false
    },
    {
        id: "landmark5",
        name: "Alfamart Ascoville",
        lat: 14.771962239375409,
        lng: 121.07683772036026,
        verified: false
    },
    {
        id: "landmark6",
        name: "7/11 QUIRINO HIGHWAY",
        lat: 14.774067484598685,
        lng: 121.07723287982336,
        verified: false
    },
    {
        id: "landmark7",
        name: "Landmark 7 - Add Coordinates (Idagdag ang coordinates)",
        lat: null,
        lng: null,
        verified: false
    },
    {
        id: "landmark8",
        name: "Landmark 8 - Add Coordinates (Idagdag ang coordinates)",
        lat: null,
        lng: null,
        verified: false
    },
    {
        id: "landmark9",
        name: "Landmark 9 - Add Coordinates (Idagdag ang coordinates)",
        lat: null,
        lng: null,
        verified: false
    },
    {
        id: "landmark10",
        name: "Landmark 10 - Add Coordinates (Idagdag ang coordinates)",
        lat: null,
        lng: null,
        verified: false
    },
    {
        id: "GS001",
        name: "Glaiza's Store (Barangay 185)",
        lat: 14.769540,
        lng: 121.079520,
        verified: false,
        approximateConnection: true
    },
    {
        id: "LS001",
        name: "Luz Store (Macopa St, Brgy 185)",
        lat: 14.770250,
        lng: 121.077360,
        verified: false,
        approximateConnection: true
    },
    {
        id: "BH001",
        name: "Bahay ni Harley (Brgy 185)",
        lat: 14.770930,
        lng: 121.079210,
        verified: false,
        approximateConnection: true
    },
    {
        id: "TB001",
        name: "Tabon Street (approximate midpoint / tinatayang gitna)",
        lat: 14.769950,
        lng: 121.075600,
        verified: false,
        approximateConnection: true
    },
    {
        id: "QH001",
        name: "Quirino Highway",
        lat: 14.769400,
        lng: 121.079400,
        verified: false,
        approximateConnection: true
    },
    {
        id: "ASCO001",
        name: "Asco",
        lat: 14.771800,
        lng: 121.076300,
        verified: false,
        approximateConnection: true
    },
    {
        id: "HC001",
        name: "Ascoville Health Center",
        lat: 14.771904195031645,
        lng: 121.07713987552938,
        verified: false,
        approximateConnection: true
    },
    {
        id: "MP001",
        name: "3S Marias Place",
        lat: 14.771739059368633,
        lng: 121.07735278838112,
        verified: false,
        approximateConnection: true
    },
    {
        id: "MRH001",
        name: "MRH SITE 2 BLDG. 2B ASCOVILLE",
        lat: 14.771625709100466,
        lng: 121.07730802989869,
        verified: false,
        approximateConnection: true
    },
    {
        id: "N002",
        name: "Emily House",
        lat: 14.77398267818099,
        lng: 121.07714905148424,
        verified: false,
        approximateConnection: true
    },
    {
        id: "N003",
        name: "Prostal Medical Clinic",
        lat: 14.772462557178027,
        lng: 121.07799947565354,
        verified: false,
        approximateConnection: true
    },
    {
        id: "N004",
        name: "Marias Place Apartelle",
        lat: 14.772617197622786,
        lng: 121.07776071620478,
        verified: false,
        approximateConnection: true
    }
];

// ==========================================
// 7 EVACUATION CENTER ENTRIES
// ==========================================

// These are editable records, NOT seven confirmed
// officially designated evacuation centers.

const CENTERS = [
    {
        id: "center",
        name: "Malaria Court - Verify Designation (Suriin kung opisyal na sentro ng paglikas)",
        lat: 14.769680,
        lng: 121.079340,
        verified: false
    },
    {
        id: "center2",
        name: "PUROK DOS COURT",
        lat: 14.766687,
        lng: 121.0769,
        verified: true
    },
    {
        id: "center3",
        name: "Ascoville Covered Court",
        lat: 14.771492,
        lng: 121.076892,
        verified: false
    },
    {
        id: "center4",
        name: "Evacuation Center 4 (Sentro ng Paglikas 4)",
        lat: null,
        lng: null,
        verified: false
    },
    {
        id: "center5",
        name: "Evacuation Center 5 (Sentro ng Paglikas 5)",
        lat: null,
        lng: null,
        verified: false
    },
    {
        id: "center6",
        name: "Evacuation Center 6 (Sentro ng Paglikas 6)",
        lat: null,
        lng: null,
        verified: false
    },
    {
        id: "center7",
        name: "Evacuation Center 7 (Sentro ng Paglikas 7)",
        lat: null,
        lng: null,
        verified: false
    }
];

// ==========================================
// ROAD NETWORK
// DEMONSTRATION DATA ONLY
// ==========================================

const ROADS = [
    {
        from: "mlr road",
        to: "center",
        distance: 105,
        hazard: 1
    },
    {
        from: "mlr road",
        to: "null",
        distance: 125,
        hazard: 2
    },
    {
        from: "gate",
        to: "gym",
        distance: 115,
        hazard: 1
    },
    {
        from: "canteen",
        to: "gym",
        distance: 130,
        hazard: 1
    },
    {
        from: "gym",
        to: "center",
        distance: 155,
        hazard: 1
    },
    {
        from: "canteen",
        to: "center",
        distance: 220,
        hazard: 4
    },
    {
        from: "gate",
        to: "center",
        distance: 285,
        hazard: 2
    }
];

// Hazard penalty for Dijkstra
const HAZARD_PENALTY = 80;
