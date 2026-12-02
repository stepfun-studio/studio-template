THE STARRY NIGHT
An interactive village after Vincent van Gogh's painting of 1889

Open The-Starry-Night.html in a WebGL 2 browser. Three.js, the terrain
paint, the sky, and the models are included. It works offline.

Touch any pigment to release its light. Loose grains drift off the moon,
cypress and roofs. Follow the in-picture controls to orbit, zoom, stir the
field, gather the stars and walk into the village. In the lane, raise the
wick, dust the baker's loaf and strike the cooper's hoop three times.
Gold lights trace a walkable path. Walk yourself or touch the ground lights to follow them.
Flickering glass, steam from the loaf and the lifted mallet mark the
workshops. Slide up or down at the lantern to set its wick. Brush the loaf
to leave flour where your finger passes. At the barrel, lift or hold the
mallet, then release it. A quick tap or Enter also works on the route.
A short line appears as you approach and face an object. Taking a step or dragging to look stops the
assisted walk. Leave route to roam from your current position. Rejoin
route resumes your next workshop. Open #guided for the full visit, or
#village-trail to begin beside the lane. Guide lists controls and stops.

Click the moon, a branch or a rooftop. Light first lifts from the
point you touched. When the ripple reaches a margin, clusters of
pigment lift from that edge and drift beyond the canvas. As it opens,
drag to the side to see lights in front of the cypress, between the
roofs and against the distant sky. Click again to stir the field.
Drag to orbit. Scroll, pinch or use the zoom buttons to examine the
individual cores and halos. Particle size adjusts their diameter.
Reassemble painting gathers the glowing grains back into the original
composition. G starts the conversion from the moon. The view button
switches between front and side. F brings back the front view.

From the painting, choose Walk into the lane to follow the
hillside path between the cottages. Use Pause walk to stop and drag
to look around. You can also hold W from the painting to walk at your
own pace. S reverses your progress along the path. Free walking begins
at the paving between the two cottages.

Walk with WASD or the arrow keys. Drag to turn your head. On a touch
screen, use the left joystick and drag elsewhere to look. R returns to
the original painting and H opens the controls. Appending #village to
the HTML address opens directly on the lane. Use #splats or #particles
for the glowing particle painting, #edge-crossing to watch the release
from the side, #flight-side for the suspended lights, #painting for the
complete artwork, or #depth for an oblique view of the painting.
Use #bakehouse, #lantern-house or #cooper to start on the street
outside the corresponding building, then explore on foot.

The explorable space includes cottage exteriors, the church square,
orchards and paths. The village is a spatial interpretation. Houses
and the church are viewed from outside.

REBUILD

Unzip the source folder and run

    python build.py The-Starry-Night.html

The builder uses the Python standard library. No network or npm
installation is needed.

world.js contains the terrain, architecture, vegetation and collision.
ivy.js grows folded leaves and stems around selected cottage corners.
lane.js adds the iron oil lantern, worn flagstones and flowering thyme.
pigment.js makes a directional oil-ridge texture for the mineral surfaces.
light.js adds moonlight, shadows, pigment relief and localized light from
the village windows. sky.js draws the sky and handles lunar picking.
relief.js registers the original image to the 3D world from one viewpoint
and samples the depth of the first visible surface for each particle.
The bundled reproduction
in starry-night.webp is derived from the public-domain Google Art Project
scan of Vincent van Gogh's The Starry Night (1889), via Wikimedia Commons.
https://commons.wikimedia.org/wiki/File:Van_Gogh_-_Starry_Night_-_Google_Art_Project.jpg
burst.js draws the round particles, their cores and their circular halos.
splat-samples.js samples pigment colour, local contrast and scene depth.
edge-flight.js maps the edge pockets and the paths between the trees and roofs.
splats.js moves the selected grains outward from a touch and draws their
round cores and Gaussian halos in depth order.
view.js controls the view and continuous camera path. app.js connects
input to the experience.
page.html and style.css define the interface.

The bundled copy of Three.js r170 is distributed under the MIT license
in vendor/THREE-LICENSE.txt.
