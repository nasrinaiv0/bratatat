# Philippine map data

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The derived databases `bgc.json`, `davao.json` and `bucana.json` are distributed under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Any rights in individual database contents are licensed under the [Database Contents License](https://opendatacommons.org/licenses/dbcl/1-0/). Retain this notice when redistributing data.

These are small, simplified excerpts. Roads, outlines, parks, water and some building heights are derived from OSM. Unspecified heights are approximations. The bridge deck uses the local projection of the mapped outline. Railings, lights, skyline, lanes, colors, simulated travel, props and game spaces are artistic interpretations. The levels have no navigation or survey use.

The source is the OSM 0.6 map endpoint. The bounding boxes are shown in longitude, latitude order. OSM changes over time, so the checked-in original export for this build is the authoritative game dataset.

| Local file | Endpoint |
| --- | --- |
| bgc.osm | [BGC west](https://api.openstreetmap.org/api/0.6/map?bbox=121.044,14.544,121.053,14.555) |
| high.osm | [BGC east](https://api.openstreetmap.org/api/0.6/map?bbox=121.0475,14.5455,121.058,14.5550) |
| davao.osm | [Downtown](https://api.openstreetmap.org/api/0.6/map?bbox=125.6035,7.0615,125.615,7.0745) |
| coast.osm | [Bucana](https://api.openstreetmap.org/api/0.6/map?bbox=125.598,7.040,125.617,7.056) |

To regenerate from saved extracts, install Python 3 and Shapely 2 then run `python tools/export_maps.py bgc.osm,high.osm davao.osm coast.osm`. The converter deduplicates ways, projects coordinates, crops, simplifies and scales by the dataset's scale factor. The game ships all geometry. No live OSM service is used for play.
