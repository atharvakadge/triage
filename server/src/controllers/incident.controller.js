const incidentService = require('../services/incident.service');

// Controllers stay thin: read validated input, call the service, send the response.

async function list(req, res) {
  const { items, meta } = await incidentService.listIncidents(req.validated.query);
  res.json({ data: items, meta });
}

async function getById(req, res) {
  const incident = await incidentService.getIncident(req.validated.params.id);
  res.json({ data: incident });
}

async function create(req, res) {
  const incident = await incidentService.createIncident(req.validated.body, req.user);
  res.status(201).json({ data: incident });
}

async function update(req, res) {
  const incident = await incidentService.updateIncident(
    req.validated.params.id,
    req.validated.body,
    req.user
  );
  res.json({ data: incident });
}

async function changeStatus(req, res) {
  const incident = await incidentService.changeStatus(req.validated.params.id, req.validated.body, req.user);
  res.json({ data: incident });
}

async function addUpdate(req, res) {
  const incident = await incidentService.addUpdate(
    req.validated.params.id,
    req.validated.body.message,
    req.user
  );
  res.status(201).json({ data: incident });
}

async function remove(req, res) {
  await incidentService.deleteIncident(req.validated.params.id, req.user);
  res.status(204).end();
}

module.exports = { list, getById, create, update, changeStatus, addUpdate, remove };
