---
title: "CSV Tools"
description: "Clean, compare, join and convert spreadsheets in your browser. Choose a tool for each step and check the result before exporting."
accent: "teal"
icon: "Table"
lastUpdated: 2026-12-20
order: 25
---

## CSV Viewer

Open a file in the [CSV Viewer & Editor](/tools/csv-viewer/). If a whole row appears in one cell, check the delimiter. For a tab-separated export, select a tab. Check that the first record appears as data if the file has no header.

## Excel to CSV

Use [Excel to CSV](/tools/excel-to-csv/) to select a worksheet or export the workbook. Keep the original workbook if you need formatting or multiple sheets in a single file.

## Data Profiler

Run [Data Profiler](/tools/data-profiler/) before cleaning a file. Check missing values and the distribution of each column. A column of customer numbers may look numeric even when leading zeros matter.

## CSV Cleaner

Use [CSV Cleaner](/tools/csv-cleaner/) to trim spaces and remove empty rows. Check the row count before removing duplicates. Two identical purchase records could represent separate sales.

## CSV Validator

In [CSV Validator](/tools/csv-validator/), check for missing fields and duplicate keys before a join. A repeated customer ID is expected in an orders table, but could create extra matches in a customer directory.

## CSV Diff

Compare exports with [CSV Diff](/tools/csv-diff/). Match by a unique ID when the rows have moved. Compare by row when the position itself matters.

## CSV Merger

In [CSV Merger](/tools/csv-merger/), stack monthly reports to append their rows. To add a customer name to each order, join the two tables on the customer ID instead. Check that the combined row count makes sense.

## CSV Splitter

Use [CSV Splitter](/tools/csv-splitter/) to divide a large import by file size or row count. Split by a column such as region when each group needs a separate file. Download the ZIP and check the first part before importing the rest.

## CSV Anonymizer

Open [CSV Anonymizer](/tools/csv-anonymizer/) and remove columns you do not need. Mask identifiers you need to keep. Review free-text fields and combinations of details that could still identify someone before sharing.

## CSV to JSON

In [CSV to JSON](/tools/csv-to-json/), check the header row before converting. For a file with columns `name,city`, each record should have a name and a city. Use the reverse direction to turn JSON records into a spreadsheet.

## CSV to SQL

Choose PostgreSQL, MySQL or SQLite in [CSV to SQL](/tools/csv-to-sql/). Review the generated table definition, especially identifier types, then check the INSERT statements against the source rows.
