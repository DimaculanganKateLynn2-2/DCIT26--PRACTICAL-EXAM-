'use strict';
const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { findClinics, geocodePlace, routeToClinic, validCoordinates } = require('../services/clinicService');
const { suggestClinicPlaces } = require('../services/clinicSuggestions');
const router = express.Router();
// Public, read-only clinic finder. This router never reads or writes account records.
router.get('/suggest', rateLimit({ windowMs: 15 * 60 * 1000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false }), async (req, res, next) => {
  try { return res.json(await suggestClinicPlaces(req.query.q)); }
  catch (error) { next(error); }
});
router.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 35, standardHeaders: 'draft-7', legacyHeaders: false, message: { message: 'Too many clinic finder requests. Try again later.' } }));

router.get('/geocode', async (req,res,next) => {
  try { return res.json(await geocodePlace(req.query.q)); }
  catch(err) { next(err); }
});
router.get('/search', async (req,res,next) => {
  try {
    const lat = Number(req.query.lat), lon = Number(req.query.lon);
    const radius = req.query.radius === undefined ? 5 : Number(req.query.radius);
    if (!req.query.lat || !req.query.lon || !validCoordinates(lat,lon) || ![3,5,10].includes(radius)) return res.status(400).json({ message: 'Valid latitude, longitude and radius (3, 5 or 10 km) are required.' });
    return res.json(await findClinics(lat,lon,radius));
  } catch(err) { next(err); }
});
router.get('/route', async (req, res, next) => {
  try {
    const { fromLat, fromLon, toLat, toLon } = req.query;
    if ([fromLat, fromLon, toLat, toLon].some(value => typeof value !== 'string' || value.trim() === '')) {
      return res.status(400).json({ message: 'Starting location and clinic coordinates are required.' });
    }
    const coords = [fromLat, fromLon, toLat, toLon].map(Number);
    if (!validCoordinates(coords[0], coords[1]) || !validCoordinates(coords[2], coords[3])) {
      return res.status(400).json({ message: 'Valid route coordinates are required.' });
    }
    return res.json(await routeToClinic(...coords));
  } catch (error) { next(error); }
});
module.exports = router;
