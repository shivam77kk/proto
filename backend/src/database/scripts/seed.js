import { closeDatabase, withTransaction } from "../../config/database.js";
import { env } from "../../config/env.js";
import { SEED_ACTOR } from "../../constants/domainConstants.js";
import { hashPassword } from "../../utils/passwordUtils.js";
import { toMysqlDatetime } from "../../utils/urlSafety.js";

// Match the ClearPort CHA reference dataset timestamps & relational integrity
const BASE_TIME_MS = Date.parse("2026-12-18T12:00:00.000Z");

function hoursAgo(hours) {
  return toMysqlDatetime(new Date(BASE_TIME_MS - hours * 60 * 60 * 1000));
}

function daysFromNow(days, hourOffset = 10) {
  const date = new Date(BASE_TIME_MS + days * 24 * 60 * 60 * 1000);
  date.setUTCHours(hourOffset, 30, 0, 0);
  return toMysqlDatetime(date);
}

async function seedDatabase() {
  const seedPassword =
    process.env.SEED_DEFAULT_PASSWORD ||
    (env.isProduction ? "" : "ClearPort@123");

  if (!seedPassword) {
    throw new Error("SEED_DEFAULT_PASSWORD must be provided when seeding in production.");
  }

  const passwordHash = await hashPassword(seedPassword);

  const users = [
    ["USR-001", "ADM-001", "Rajesh Mehta", "admin@clearportcha.com", passwordHash, "Admin", "Platform & Carrier Operations", "+91 98201 44110", SEED_ACTOR, hoursAgo(720), "ADM-001", hoursAgo(48), 1],
    ["USR-002", "OM-104", "Priya Nair", "priya.om@clearportcha.com", passwordHash, "OperationManager", "JNPT & West Coast Clearance", "+91 98204 77812", "ADM-001", hoursAgo(600), "ADM-001", hoursAgo(12), 1],
    ["USR-003", "OM-109", "Vikram Kulkarni", "vikram.om@clearportcha.com", passwordHash, "OperationManager", "Mundra & ICD Desk", "+91 98119 60341", "ADM-001", hoursAgo(480), "ADM-001", hoursAgo(24), 1],
    ["USR-004", "ADM-002", "Sneha Deshmukh", "sneha.admin@clearportcha.com", passwordHash, "Admin", "Carrier Network & Compliance", "+91 97690 22589", "ADM-001", hoursAgo(320), "ADM-001", hoursAgo(72), 1],
    ["USR-005", "OM-098", "Rohit Verma", "rohit.om@clearportcha.com", passwordHash, "OperationManager", "Chennai Terminal Ops", "+91 98401 11904", "ADM-001", hoursAgo(900), "ADM-001", hoursAgo(180), 0],
  ];

  const shippingCompanies = [
    ["SC-01", "MSC (Mediterranean Shipping Co.)", 1, "https://www.msc.com/en/track-a-shipment", "Active", "ADM-001", hoursAgo(700), "ADM-001", hoursAgo(36), 1],
    ["SC-02", "Maersk Line", 1, "https://www.maersk.com/tracking", "Active", "ADM-001", hoursAgo(690), "ADM-001", hoursAgo(20), 1],
    ["SC-03", "CMA CGM", 1, "https://www.cma-cgm.com/ebusiness/tracking", "Active", "ADM-001", hoursAgo(640), "ADM-002", hoursAgo(14), 1],
    ["SC-04", "Hapag-Lloyd", 1, "https://www.hapag-lloyd.com/en/online-business/track/track-by-booking-solution.html", "Active", "ADM-001", hoursAgo(580), "ADM-001", hoursAgo(50), 1],
    ["SC-05", "ONE (Ocean Network Express)", 0, "", "Active", "ADM-002", hoursAgo(400), "ADM-002", hoursAgo(15), 1],
    ["SC-06", "COSCO Shipping Lines", 0, "", "Inactive", "ADM-001", hoursAgo(820), "ADM-001", hoursAgo(240), 0],
  ];

  const containers = [
    ["TRIU7467845", "GALBV - Libreville Port", "ITGOA - Genova Terminal", daysFromNow(4, 9), "SC-01", "Apex Global Polymers Ltd.", "Industrial Grade HDPE Resin (24 MT)", "Plot 14, Via Mare Industrial Park, Genova 16121, Italy", "+39 010 555 0194", "logistics@apexpolymers.com", "InTransit", "OM-104", hoursAgo(320), "System", hoursAgo(2), 1],
    ["MSCU4829104", "CNSHA - Shanghai Yangshan", "INNSA - Nhava Sheva (JNPT)", daysFromNow(-4, 14), "SC-01", "Bharat Precision Robotics Pvt. Ltd.", "CNC Servo Drives & Industrial Actuators", "Plot E-42, MIDC Chakan Phase II, Pune, MH 410501", "+91 20 6721 8840", "imports@bharatprecision.in", "Arrived", "OM-104", hoursAgo(410), "OM-104", hoursAgo(5), 1],
    ["MAEU9201442", "DEHAM - Port of Hamburg", "INMUN - Mundra APSEZ", daysFromNow(-8, 11), "SC-02", "Zenith Pharma Formulations", "Cleanroom Sterile Filtration Assemblies", "Survey 208, Sanand Pharma SEZ, Ahmedabad, GJ 382110", "+91 79 4002 9912", "supplychain@zenithpharma.co.in", "Arrived", "OM-109", hoursAgo(500), "System", hoursAgo(4), 1],
    ["CMAU6610293", "AEDXB - Jebel Ali DP World", "INNSA - Nhava Sheva (JNPT)", daysFromNow(2, 16), "SC-03", "Reliance Agro Chemicals", "Specialty Fertilizer Additive Drums", "Unit 9, Taloja MIDC Chemical Zone, Navi Mumbai 410208", "+91 22 2741 3309", "clearance@relianceagro.in", "InTransit", "OM-104", hoursAgo(180), "System", hoursAgo(3), 1],
    ["HLXU3394810", "NLRTM - Rotterdam Maasvlakte", "INMAA - Chennai Port Trust", daysFromNow(-2, 8), "SC-04", "Southern Auto Components Ltd.", "High-Tensile Alloy Forging Blanks", "Sriperumbudur Auto Cluster, Kanchipuram, TN 602105", "+91 44 2716 4410", "exim@southernauto.com", "InTransit", "OM-109", hoursAgo(260), "OM-109", hoursAgo(11), 1],
    ["ONEU5581920", "SGSIN - PSA Singapore Terminal", "INNSA - Nhava Sheva (JNPT)", daysFromNow(-1, 13), "SC-05", "Kalyani Semiconductor Systems", "Silicon Wafer Packaging & ESD Racks", "Whitefield Tech Corridor, Bengaluru, KA 560066", "+91 80 4190 7721", "customs@kalyanisemi.in", "Arrived", "OM-104", hoursAgo(190), "OM-104", hoursAgo(9), 1],
    ["MSDU7892575", "USNYC - Port Newark Terminal", "INNSA - Nhava Sheva (JNPT)", daysFromNow(9, 10), "SC-01", "Surya Solar Photovoltaics", "EVA Encapsulant Film Rolls (40ft HC)", "Pithampur Industrial Area Sector III, Dhar, MP 454775", "+91 731 244 8102", "imports@suryasolar.in", "YetToStart", "OM-104", hoursAgo(30), "OM-104", hoursAgo(8), 1],
    ["MAEU7741208", "KRPUS - Busan New Port", "INMUN - Mundra APSEZ", daysFromNow(6, 15), "SC-02", "Horizon EV Battery Works", "Lithium Iron Phosphate Cathode Precursor", "Dholera SIR Industrial Block 4, Bhavnagar, GJ 382455", "+91 79 6610 2231", "logistics@horizonev.in", "InTransit", "OM-109", hoursAgo(140), "System", hoursAgo(6), 1],
    ["CMAU1188240", "JPTYO - Port of Tokyo", "INMAA - Chennai Port Trust", daysFromNow(-11, 12), "SC-03", "Deccan Medical Imaging", "MRI Cryogenic Cooling Subsystems", "Genome Valley Phase II, Shamirpet, Hyderabad 500078", "+91 40 2348 9100", "compliance@deccanmed.com", "Arrived", "OM-109", hoursAgo(620), "OM-109", hoursAgo(18), 1],
    ["HLXU8820114", "GBFXT - Felixstowe Port", "INNSA - Nhava Sheva (JNPT)", daysFromNow(-5, 9), "SC-04", "Vanguard Textile Machinery", "Air-Jet Loom Weaving Modules", "GIDC Pandesara Textile Park, Surat, GJ 394221", "+91 261 289 4520", "importdesk@vanguardtextile.in", "Delivered", "OM-104", hoursAgo(520), "OM-104", hoursAgo(16), 1],
    ["MSCU6012994", "ITGOA - Genova Terminal", "INMUN - Mundra APSEZ", daysFromNow(12, 18), "SC-01", "MarbleCraft Architectural Imports", "Carrara Statuario Marble Slabs (Crated)", "Kishangarh Marble Mandi Road, Ajmer, RJ 305801", "+91 1463 240 881", "orders@marblecraft.in", "YetToStart", "OM-109", hoursAgo(22), "OM-109", hoursAgo(22), 1],
    ["MAEU3104982", "CNSHA - Shanghai Yangshan", "INNSA - Nhava Sheva (JNPT)", daysFromNow(-3, 7), "SC-02", "Aether Cold Chain Logistics", "Pharmaceutical Reefer Compressor Units", "Bhiwandi Logistics Park Bldg C, Thane, MH 421302", "+91 2522 618 400", "fleet@aethercold.in", "Delivered", "OM-104", hoursAgo(470), "OM-104", hoursAgo(28), 1],
    ["CMAU9034117", "AEDXB - Jebel Ali DP World", "INMUN - Mundra APSEZ", daysFromNow(-22, 11), "SC-03", "IndoGulf Petrochem Corp.", "Base Oil Viscosity Modifiers", "Hazira Port Industrial Estate, Surat, GJ 394270", "+91 261 280 9901", "ops@indogulfpetro.com", "Archived", "OM-109", hoursAgo(840), "OM-109", hoursAgo(240), 1],
    ["MSCU1928374", "SGSIN - PSA Singapore Terminal", "INMAA - Chennai Port Trust", daysFromNow(-30, 10), "SC-01", "Coromandel Electronics Ltd.", "SMT Pick-and-Place Feeder Banks", "Ambattur Industrial Estate, Chennai, TN 600058", "+91 44 2625 7120", "imports@coromandelelec.in", "Archived", "OM-104", hoursAgo(960), "OM-104", hoursAgo(380), 1],
  ];

  const trackingLogs = [
    ["TRK-1001", "TRIU7467845", null, "YetToStart", "Container Yard • GALBV", "Empty Picked Up & Booking Confirmed", "Origin Depot", "Container booked at Libreville GALBV depot; empty container picked up for stuffing.", "OM-104", hoursAgo(320), "OM-104", hoursAgo(320), 1],
    ["TRK-1002", "TRIU7467845", "YetToStart", "InTransit", "Libreville GALBV", "Gate In & Loaded on Vessel", "MSC LIPSIA III • WG434R", "Carrier portal confirmed Gate-In and loading aboard MSC LIPSIA III at Libreville.", "System", hoursAgo(190), "System", hoursAgo(190), 1],
    ["TRK-1003", "TRIU7467845", "InTransit", "InTransit", "Lome TGLFW", "Transshipment Loaded & Departed", "MSC VIDHI • MT435R", "Transshipment completed at Lome TGLFW; loaded onto feeder vessel MSC VIDHI en route to Genova.", "System", hoursAgo(42), "System", hoursAgo(42), 1],
    ["TRK-1004", "TRIU7467845", "InTransit", "InTransit", "Las Palmas ESLPA", "Vessel Transit Verified", "MSC VIDHI • MT435R", "Automated carrier sync confirmed vessel MSC VIDHI approaching Las Palmas on schedule.", "System", hoursAgo(2), "System", hoursAgo(2), 1],
    ["TRK-1005", "MSCU4829104", null, "YetToStart", "Shanghai CNSHA", "Shipment Registered", "Origin Terminal", "CHA Job created; exporter packing list and commercial invoice verified.", "OM-104", hoursAgo(410), "OM-104", hoursAgo(410), 1],
    ["TRK-1006", "MSCU4829104", "YetToStart", "InTransit", "Shanghai Yangshan CNSHA", "Vessel Departed Origin Port", "MSC ARIES", "MSC tracking portal confirmed vessel sailed from Shanghai Yangshan terminal.", "System", hoursAgo(260), "System", hoursAgo(260), 1],
    ["TRK-1007", "MSCU4829104", "InTransit", "Arrived", "Nhava Sheva INNSA", "Discharged at Destination Port", "JNPT Terminal", "Container discharged at JNPT Terminal. Customs classification reply submitted on ICEGATE.", "OM-104", hoursAgo(5), "OM-104", hoursAgo(5), 1],
    ["TRK-1008", "MAEU9201442", null, "YetToStart", "Hamburg DEHAM", "Cold-Chain Booking Created", "Hamburg Depot", "Booked under Maersk Pharma priority manifest at Hamburg.", "OM-109", hoursAgo(500), "OM-109", hoursAgo(500), 1],
    ["TRK-1009", "MAEU9201442", "YetToStart", "InTransit", "Hamburg DEHAM", "Departed Port of Loading", "MAERSK ENSENADA", "Automated sync verified Maersk vessel departure from Hamburg.", "System", hoursAgo(340), "System", hoursAgo(340), 1],
    ["TRK-1010", "MAEU9201442", "InTransit", "Arrived", "Mundra INMUN", "Arrived & Awaiting Clearance", "Mundra APSEZ", "Discharged at Mundra APSEZ; awaiting port NOC clearance — flagged for priority clearance.", "System", hoursAgo(4), "System", hoursAgo(4), 1],
    ["TRK-1011", "CMAU6610293", null, "YetToStart", "Jebel Ali AEDXB", "Consignment Initialized", "Dubai Depot", "Job registered for Jebel Ali to Nhava Sheva chemical drum consignment.", "OM-104", hoursAgo(180), "OM-104", hoursAgo(180), 1],
    ["TRK-1012", "CMAU6610293", "YetToStart", "InTransit", "Jebel Ali AEDXB", "Vessel Sailing Confirmed", "CMA CGM MARCO POLO", "CMA CGM portal confirmed vessel sailed from Jebel Ali Terminal 2.", "System", hoursAgo(3), "System", hoursAgo(3), 1],
    ["TRK-1013", "HLXU3394810", null, "YetToStart", "Rotterdam NLRTM", "Booking Confirmed", "Rotterdam Maasvlakte", "Order initialized for Rotterdam alloy blanks.", "OM-109", hoursAgo(260), "OM-109", hoursAgo(260), 1],
    ["TRK-1014", "HLXU3394810", "YetToStart", "InTransit", "Colombo Hub LKCMB", "Transshipment Hold (+2d)", "HAPAG EXPRESS", "Transshipment delay at Colombo hub (+48 hrs); revised ETA shared with consignee.", "OM-109", hoursAgo(11), "OM-109", hoursAgo(11), 1],
    ["TRK-1015", "ONEU5581920", null, "YetToStart", "Singapore SGSIN", "Manual Tracking Assigned", "PSA Terminal", "Manual carrier tracking assigned (online portal disabled for this carrier).", "OM-104", hoursAgo(190), "OM-104", hoursAgo(190), 1],
    ["TRK-1016", "ONEU5581920", "YetToStart", "InTransit", "Singapore SGSIN", "Vessel Departed", "ONE EAGLE", "Carrier agent confirmed departure from PSA Singapore via shipping notice.", "OM-104", hoursAgo(96), "OM-104", hoursAgo(96), 1],
    ["TRK-1017", "ONEU5581920", "InTransit", "Arrived", "Nhava Sheva INNSA", "Berthing Confirmed at GTI", "JNPT GTI", "Berthing confirmed at Nhava Sheva GTI terminal; BOE duty assessment under review.", "OM-104", hoursAgo(9), "OM-104", hoursAgo(9), 1],
    ["TRK-1018", "MSDU7892575", null, "YetToStart", "Newark USNYC", "Awaiting Stuffing & Gate-In", "Port Newark", "Booking confirmed at Port Newark; awaiting empty pickup & customs export seal.", "OM-104", hoursAgo(8), "OM-104", hoursAgo(8), 1],
    ["TRK-1019", "MAEU7741208", null, "YetToStart", "Busan KRPUS", "DG Declaration Cleared", "Busan New Port", "Hazardous DG declaration cleared at Busan New Port.", "OM-109", hoursAgo(140), "OM-109", hoursAgo(140), 1],
    ["TRK-1020", "MAEU7741208", "YetToStart", "InTransit", "Malacca Strait", "Ocean Transit On Schedule", "MAERSK HONAM", "Maersk portal sync confirmed vessel crossing Malacca Strait on schedule.", "System", hoursAgo(6), "System", hoursAgo(6), 1],
    ["TRK-1021", "CMAU1188240", null, "YetToStart", "Tokyo JPTYO", "Medical Consignment Created", "Port of Tokyo", "Cryogenic medical equipment job initialized.", "OM-109", hoursAgo(620), "OM-109", hoursAgo(620), 1],
    ["TRK-1022", "CMAU1188240", "YetToStart", "InTransit", "Tokyo JPTYO", "Ocean Departure Verified", "CMA CGM TAGE", "CMA CGM automated tracking confirmed sailing from Tokyo.", "System", hoursAgo(420), "System", hoursAgo(420), 1],
    ["TRK-1023", "CMAU1188240", "InTransit", "Arrived", "Chennai INMAA", "Customs Physical Examination Hold", "Chennai Port Trust", "Pending 100% physical customs examination & radiation safety NOC at Chennai Port.", "OM-109", hoursAgo(18), "OM-109", hoursAgo(18), 1],
    ["TRK-1024", "HLXU8820114", null, "YetToStart", "Felixstowe GBFXT", "Booking Confirmed", "Felixstowe Terminal", "Created Felixstowe textile machinery consignment.", "OM-104", hoursAgo(520), "OM-104", hoursAgo(520), 1],
    ["TRK-1025", "HLXU8820114", "YetToStart", "InTransit", "Felixstowe GBFXT", "Vessel Departed UK Port", "AL NEFUD", "Hapag-Lloyd sync confirmed vessel departed UK port.", "System", hoursAgo(310), "System", hoursAgo(310), 1],
    ["TRK-1026", "HLXU8820114", "InTransit", "Arrived", "Nhava Sheva INNSA", "Discharged & BOE Assessed", "JNPT Terminal", "Discharged at JNPT; BOE assessed and customs duty paid.", "OM-104", hoursAgo(72), "OM-104", hoursAgo(72), 1],
    ["TRK-1027", "HLXU8820114", "Arrived", "Delivered", "Surat Textile Park", "Out-of-Charge & Delivered", "Final Delivery", "Out-of-Charge granted; gated out and delivered to Surat Textile Park.", "OM-104", hoursAgo(16), "OM-104", hoursAgo(16), 1],
    ["TRK-1028", "MSCU6012994", null, "YetToStart", "Genova ITGOA", "Quarry Inspection Complete", "Genova Yard", "Quarry inspection complete in Genova; container stuffing scheduled.", "OM-109", hoursAgo(22), "OM-109", hoursAgo(22), 1],
    ["TRK-1029", "MAEU3104982", null, "YetToStart", "Shanghai CNSHA", "Reefer Booking Created", "Shanghai Depot", "Cold chain consignment registered.", "OM-104", hoursAgo(470), "OM-104", hoursAgo(470), 1],
    ["TRK-1030", "MAEU3104982", "Arrived", "Delivered", "Bhiwandi Cold Hub", "Green Channel Clearance & Delivered", "Final Delivery", "Cleared via Green Channel RMS and delivered to Bhiwandi Cold Hub.", "OM-104", hoursAgo(28), "OM-104", hoursAgo(28), 1],
    ["TRK-1031", "CMAU9034117", "Delivered", "Archived", "Mundra Depot", "Empty Return & File Archived", "Closed", "Empty container returned to depot; billing closed & shipment archived.", "OM-109", hoursAgo(240), "OM-109", hoursAgo(240), 1],
    ["TRK-1032", "MSCU1928374", "Delivered", "Archived", "Chennai Depot", "POD Filed & Archived", "Closed", "Final POD uploaded and customs clearing file archived.", "OM-104", hoursAgo(380), "OM-104", hoursAgo(380), 1],
  ];

  const syncJobs = [
    ["SYNC-9041", "TRIU7467845", "SC-01", "https://www.msc.com/en/track-a-shipment", 118, "Completed", "InTransit", hoursAgo(2), "MSC VIDHI waypoint verified near Las Palmas ESLPA; schedule on time.", "System", hoursAgo(2), "System", hoursAgo(2), 1],
    ["SYNC-9040", "CMAU6610293", "SC-03", "https://www.cma-cgm.com/ebusiness/tracking", 112, "Completed", "InTransit", hoursAgo(3), "Jebel Ali sailing confirmed; JNPT arrival schedule verified.", "System", hoursAgo(3), "System", hoursAgo(3), 1],
    ["SYNC-9039", "MAEU9201442", "SC-02", "https://www.maersk.com/tracking", 179, "Completed", "Arrived", hoursAgo(4), "Mundra APSEZ discharge milestone captured from Maersk tracking portal.", "System", hoursAgo(4), "System", hoursAgo(4), 1],
    ["SYNC-9038", "MAEU7741208", "SC-02", "https://www.maersk.com/tracking", 121, "Completed", "InTransit", hoursAgo(6), "Vessel transit confirmed on schedule via Malacca Strait.", "System", hoursAgo(6), "System", hoursAgo(6), 1],
  ];

  const trends = [
    ["W1 Nov", 1, 2, 2, 2, 3, 14, SEED_ACTOR, hoursAgo(600), SEED_ACTOR, hoursAgo(600), 1],
    ["W2 Nov", 2, 2, 3, 3, 5, 16, SEED_ACTOR, hoursAgo(500), SEED_ACTOR, hoursAgo(500), 1],
    ["W3 Nov", 3, 3, 3, 2, 6, 17, SEED_ACTOR, hoursAgo(400), SEED_ACTOR, hoursAgo(400), 1],
    ["W4 Nov", 4, 3, 4, 4, 8, 19, SEED_ACTOR, hoursAgo(300), SEED_ACTOR, hoursAgo(300), 1],
    ["W1 Dec", 5, 4, 4, 4, 9, 20, SEED_ACTOR, hoursAgo(200), SEED_ACTOR, hoursAgo(200), 1],
    ["W2 Dec", 6, 4, 4, 5, 10, 22, SEED_ACTOR, hoursAgo(100), SEED_ACTOR, hoursAgo(100), 1],
  ];

  await withTransaction(async (conn) => {
    for (const row of users) {
      await conn.query(
        `INSERT INTO users
         (UserId, EmployeeId, FullName, Email, PasswordHash, Role, Department, Phone, CreatedBy, CreatedDate, UpdatedBy, UpdatedDate, IsActive)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE UserId = UserId`,
        row
      );
    }

    for (const row of shippingCompanies) {
      await conn.query(
        `INSERT INTO shipping_companies
         (CompanyId, CompanyName, OnlineTrackingAvailable, OnlineTrackingUrl, Status, CreatedBy, CreatedDate, UpdatedBy, UpdatedDate, IsActive)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE CompanyId = CompanyId`,
        row
      );
    }

    for (const row of containers) {
      await conn.query(
        `INSERT INTO containers
         (ContainerId, SourcePort, DestinationPort, Eta, ShippingCompanyId, CustomerName, ItemName, Address, CustomerPhone, CustomerEmail, Status, CreatedBy, CreatedDate, UpdatedBy, UpdatedDate, IsActive)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE ContainerId = ContainerId`,
        row
      );
    }

    for (const row of trackingLogs) {
      await conn.query(
        `INSERT INTO container_tracking
         (TrackingId, ContainerId, OldStatus, NewStatus, Location, MilestoneTitle, VesselName, Comment, CreatedBy, CreatedDate, UpdatedBy, UpdatedDate, IsActive)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE TrackingId = TrackingId`,
        row
      );
    }

    for (const row of syncJobs) {
      await conn.query(
        `INSERT INTO carrier_sync_jobs
         (JobId, ContainerId, ShippingCompanyId, PortalUrl, DurationSec, JobStatus, ExtractedStatus, ExecutedAt, Summary, CreatedBy, CreatedDate, UpdatedBy, UpdatedDate, IsActive)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE JobId = JobId`,
        row
      );
    }

    for (const row of trends) {
      await conn.query(
        `INSERT INTO clearance_trends
         (WeekLabel, SortOrder, ClearedCount, InTransitCount, DelayedCount, AutoSyncedCount, ManualCount, CreatedBy, CreatedDate, UpdatedBy, UpdatedDate, IsActive)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE WeekLabel = WeekLabel`,
        row
      );
    }
  });

  console.log(
    `Seed complete for "${env.DB_NAME}" (idempotent): users=${users.length}, shipping_companies=${shippingCompanies.length}, containers=${containers.length}, container_tracking=${trackingLogs.length}, carrier_sync_jobs=${syncJobs.length}, clearance_trends=${trends.length}`
  );
}

seedDatabase()
  .catch((err) => {
    console.error("Seed failed:", err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDatabase();
  });
