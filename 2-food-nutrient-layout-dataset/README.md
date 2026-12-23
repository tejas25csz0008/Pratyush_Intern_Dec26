# 2 - Food Nutrient Layout Dataset (export + per-image annotations)

This folder holds a Colab notebook that loads a public nutrition-label OCR dataset from Hugging Face, converts every sample into an image plus a JSON annotation file, and zips the result for download.

## What the notebook does

| Cell | Step | Output |
|---|---|---|
| 0 | `pip install datasets pillow matplotlib tqdm` | Dependencies |
| 1 | `load_dataset("openfoodfacts/nutrient-detection-layout")` | `train` = 2,884 rows, `test` = 199 rows |
| 2 | Print one training sample token by token: text, box, NER label | Sanity check |
| 3 | Draw boxes on one image (lime = labelled token, red = `O`) | Visual check |
| 4 | Write `image_XXXXX.png` and `image_XXXXX.json` for each split | `Food_OCR_Dataset/{train,test}/{images,annotations}` |
| 5 | Zip `/content/Food_OCR_Dataset` and trigger a browser download | `Food_OCR_Dataset.zip` |
| 6 | Show one sample's JSON (`image_id`, `barcode`, `image_size`, token list) | Printed JSON |
| 7 | Save that one sample as `sample_annotation.json` and download it | Single JSON |

## Source

- Hugging Face dataset: `openfoodfacts/nutrient-detection-layout`
- Splits: `train` (2,884) and `test` (199)
- Fields per row: `tokens`, `bboxes` (normalised to 0-1000), `ner_tags`, `image`, `meta` (includes `barcode`)
- Content: photos of food nutrition tables, with word-level boxes and NER tags

The dataset is public, so the notebook needs no token. Check the dataset card on Hugging Face for its licence before reuse.

## Output format

Each image gets one JSON file with the same stem:

```
Food_OCR_Dataset/
  train/
    images/image_00000.png
    annotations/image_00000.json
  test/
    images/...
    annotations/...
```

Cell 4 writes this JSON per image:

```json
{
  "image": "image_00000.png",
  "width": 600,
  "height": 498,
  "barcode": "8003495103883",
  "annotations": [
    {
      "text": "DICHIARAZIONE",
      "bbox": [186, 42, 518, 88],
      "normalized_bbox": [310, 84, 863, 177],
      "ner_label": "O",
      "needs_review": false
    }
  ]
}
```

- `bbox` is in pixels: the normalised 0-1000 box is scaled to the image size.
- `needs_review` is `true` when the token is blank or its box falls outside the image or has zero area.

Cell 7 writes a different, simpler JSON for one sample (`image_id`, `image_size`, `bbox` left in normalised units). Use the cell 4 format for batch work.

## Notes

- The annotations are generated automatically from the dataset's own tags. They are not hand-checked.
- The notebook saves to `/content`, which is Colab's temporary disk. Download the zip before the session ends.
- This is not the product-label photo set in folder 1 (Amazon, Ebay, Ebid). It is a separate nutrition-table dataset.

## Files

- `dataset_and_annotation.ipynb`: the Colab notebook, unchanged
