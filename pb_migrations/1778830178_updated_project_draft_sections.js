/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_4106851585")

  // update collection data
  unmarshal({
    "indexes": [
      "CREATE UNIQUE INDEX idx_project_draft_sections_project_stage ON project_draft_sections (projectId, stage)"
    ]
  }, collection)

  // add field
  collection.fields.addAt(1, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text1821597943",
    "max": 0,
    "min": 0,
    "name": "projectId",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_4106851585")

  // update collection data
  unmarshal({
    "indexes": [
      "CREATE UNIQUE INDEX idx_project_draft_sections_stage ON project_draft_sections (stage)"
    ]
  }, collection)

  // remove field
  collection.fields.removeById("text1821597943")

  return app.save(collection)
})
