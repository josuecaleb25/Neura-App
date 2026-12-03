# Reconocimiento de imágenes

El recorte central y la normalización de píxeles en `imageInference.ts` reproducen el comportamiento de la biblioteca de imágenes de Google Teachable Machine. Se tomaron como referencia `libraries/image/src/utils/canvas.ts` y `libraries/image/src/utils/tf.ts` del repositorio `googlecreativelab/teachablemachine-community` (Copyright 2019 Google LLC, licencia Apache 2.0):

- https://github.com/googlecreativelab/teachablemachine-community/blob/master/libraries/image/src/utils/canvas.ts
- https://github.com/googlecreativelab/teachablemachine-community/blob/master/libraries/image/src/utils/tf.ts

Los pesos y metadatos originales de los modelos integrados no se modifican.
