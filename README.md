# Musiri Solar Quotation & Site Analysis

A browser-based preliminary solar site analysis and quotation tool for Musiri, Trichy, Tamil Nadu.

## New in this version
- KML/KMZ roof footprint import
- Manual roof polygon drawing directly on the map
- Street / Satellite map switch (satellite is recommended for manual roof tracing)
- Go-to-coordinate control
- Roof area and usable-area estimate
- Panel sizing and recommended kWp
- Solar resource and monthly generation estimate
- On-grid / Hybrid / Off-grid comparison
- Editable battery, installation, AMC, GST and subsidy assumptions
- Detailed multi-page customer quotation PDF
- Editable company details, payment terms, warranty and terms & conditions
- BOM/specification section in the quotation
- CSV export

## Run
Use a local web server because browser security rules can restrict local file/API behaviour:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Manual roof drawing
1. Switch **Map view → Satellite**.
2. Enter latitude/longitude and click **Go to coordinates**, or navigate the map manually.
3. Click **Draw roof on map**.
4. Click each visible roof corner.
5. Click **Finish polygon** (or double-click after at least three points).
6. The calculated roof area becomes the input for solar sizing and quotation.

## Important
This is a preliminary quotation tool. Solar generation, roof packing, structural design, shading, electrical protection, utility approvals, subsidy eligibility, taxes and final pricing must be verified during physical site survey and final engineering.
