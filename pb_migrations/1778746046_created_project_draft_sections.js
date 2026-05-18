/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = new Collection({
    "createRule": "",
    "deleteRule": "",
    "fields": [
      {
        "autogeneratePattern": "[a-z0-9]{15}",
        "help": "",
        "hidden": false,
        "id": "text3208210256",
        "max": 15,
        "min": 15,
        "name": "id",
        "pattern": "^[a-z0-9]+$",
        "presentable": false,
        "primaryKey": true,
        "required": true,
        "system": true,
        "type": "text"
      },
      {
        "help": "",
        "hidden": false,
        "id": "select3262944105",
        "maxSelect": 1,
        "name": "stage",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "select",
        "values": [
          "STYLE",
          "CHARACTER",
          "WORLD",
          "CONTENT",
          "COMPLETE"
        ]
      },
      {
        "help": "",
        "hidden": false,
        "id": "select2063623452",
        "maxSelect": 1,
        "name": "status",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "select",
        "values": [
          "DRAFT",
          "CONFIRMED"
        ]
      },
      {
        "autogeneratePattern": "",
        "help": "",
        "hidden": false,
        "id": "text2311858430",
        "max": 0,
        "min": 0,
        "name": "rawConversationSummary",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": false,
        "system": false,
        "type": "text"
      },
      {
        "help": "",
        "hidden": false,
        "id": "json1020335464",
        "maxSize": 0,
        "name": "structuredDraft",
        "presentable": false,
        "required": false,
        "system": false,
        "type": "json"
      },
      {
        "help": "",
        "hidden": false,
        "id": "date3291632782",
        "max": "",
        "min": "",
        "name": "confirmedAt",
        "presentable": false,
        "required": false,
        "system": false,
        "type": "date"
      }
    ],
    "id": "pbc_4106851585",
    "indexes": [
      "CREATE UNIQUE INDEX idx_project_draft_sections_stage ON project_draft_sections (stage)"
    ],
    "listRule": "",
    "name": "project_draft_sections",
    "system": false,
    "type": "base",
    "updateRule": "",
    "viewRule": ""
  });

  return app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_4106851585");

  return app.delete(collection);
})
