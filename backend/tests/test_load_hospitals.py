"""Loader for the National Hospital Directory, tested on fictional rows that use the directory's real column names."""
import importlib.util, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("load_hospitals", ROOT / "scripts" / "load_hospitals.py")
lh = importlib.util.module_from_spec(spec); spec.loader.exec_module(lh)

COLS = ["Sr_No", "Location_Coordinates", "Location", "Hospital_Name", "Hospital_Category", "Hospital_Care_Type",
        "Discipline_Systems_of_Medicine", "Address_Original_First_Line", "State", "District", "Telephone", "Mobile_Number",
        "Emergency_Num", "Specialties", "Facilities", "Accreditation", "Emergency_Services"]

def row(**kw):
    r = {c: "" for c in COLS}; r.update(kw); return r

ROWS = [
    row(Sr_No="1", Location_Coordinates="23.2500, 77.4000", Hospital_Name="Test Ortho Hospital", Hospital_Category="Private",
        State="Madhya Pradesh", District="Bhopal", Specialties="Orthopaedics, General Surgery", Accreditation="NABH",
        Emergency_Num="9999999999", Emergency_Services="24x7", Telephone="0755-0000000"),
    row(Sr_No="2", Location_Coordinates="77.80, 23.52", Hospital_Name="Test District Hospital", Hospital_Category="Public/ Government",
        State="Madhya Pradesh", District="Vidisha", Specialties="Gynaecology"),           # lon,lat order
    row(Sr_No="3", Location_Coordinates="28.61, 77.20", Hospital_Name="Wrong Place Hospital", Hospital_Category="Private",
        State="Madhya Pradesh", District="Indore"),                                      # coordinates in Delhi
    row(Sr_No="4", Location_Coordinates="", Hospital_Name="No Coords Hospital", State="Madhya Pradesh", District="Sehore"),
    row(Sr_No="5", Location_Coordinates="23.2500, 77.4000", Hospital_Name="Test Ortho Hospital", Hospital_Category="Private",
        State="Madhya Pradesh", District="Bhopal"),                                      # duplicate
    row(Sr_No="6", Location_Coordinates="23.33, 77.78", Hospital_Name="Unknown Type Clinic", State="Madhya Pradesh",
        District="Raisen", Emergency_Num="108"),                                         # no category, no emergency services
    row(Sr_No="8", Location_Coordinates="22.72, 75.86", Hospital_Name="Test Private Indore", Hospital_Category="Private",
        State="Madhya Pradesh", District="Indore"),                                      # private, accreditation blank
    row(Sr_No="7", Location_Coordinates="23.25, 77.40", Hospital_Name="Other State Hospital", Hospital_Category="Private",
        State="Rajasthan", District="Bhopal"),
]

def test_convert_real_layout():
    out, skipped = lh.convert(ROWS, "test.csv")
    names = {h["name"]: h for h in out}
    assert set(names) == {"Test Ortho Hospital", "Test District Hospital", "Unknown Type Clinic", "Test Private Indore"}
    assert names["Test Private Indore"]["category"] == "private_unstated"  # blank accreditation is not "non-NABH"
    o = names["Test Ortho Hospital"]
    assert o["category"] == "private_nabh" and "orthopaedics" in o["specialties"] and o["emergency_24x7"] == "yes"
    assert o["phone"] == "0755-0000000" and o["source"].startswith("National Hospital Directory")
    d = names["Test District Hospital"]
    assert d["category"] == "government" and d["city"] == "vidisha" and abs(d["lat"] - 23.52) < 1e-6
    u = names["Unknown Type Clinic"]
    assert u["category"] == "Not available" and u["emergency_24x7"] == "Not available"  # never guessed
    assert skipped == {"coordinates outside district": 1, "no coordinates": 1, "duplicate": 1}
