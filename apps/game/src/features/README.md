# Flight and world

`sections/` owns both basin starts, scene assembly and route beats. `player/` simulates the courier independently of its visual model in `aircraft/`. `city/` and `traffic/` provide scenery, moving roots and collision proxies. `world/` combines exhaust sources. The instruments in `hud/` use flight state and the actual dock location. Keep feature interfaces small and use core events for mission transitions.
