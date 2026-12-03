init python:
    renpy.register_shader("custom.old_film2", variables="""
        uniform float u_time;
        uniform vec2 u_model_size;
        uniform sampler2D tex0;
        varying vec2 v_tex_coord;
    """, fragment_functions="""
        float rand(vec2 co) {
            return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
        }

        float randomBlotch(float t, vec2 uv, vec2 res) {
            float seed = floor(t * 12.0); // Замедлили появление мушек (было 24.0)
            vec2 p = vec2(rand(vec2(seed, 1.0)), rand(vec2(seed, 2.0)));
            float size = 0.0015 * rand(vec2(seed, 3.0)); // Уменьшили размер в 2 раза
            
            vec2 diff = (uv - p);
            diff.x *= res.x / res.y;
            
            // Сделали мушки почти незаметными (0.8 вместо 0.35)
            return (dot(diff, diff) < size * size) ? 0.8 : 1.0;
        }
    """, fragment_300="""
        vec2 uv = v_tex_coord;
        vec4 color = texture2D(tex0, uv);
        
        // 1. СКОРОСТЬ (сделали чуть спокойнее)
        float t = floor(u_time * 120.0);
        
        // 2. МЯГКИЙ ШУМ 
        // Множитель 0.04 вместо 0.12 — шум станет едва уловимым
        float noise = (rand(uv + u_time) - 0.5) * 0.08;
        
        // 3. МУШКИ
        float blotch = randomBlotch(u_time, uv, u_model_size);
        
        vec3 finalColor = color.rgb * blotch + noise;
        
        // 4. ОЧЕНЬ ЛЕГКАЯ ВИНЬЕТКА
        // Срезаем только самые края, почти не затемняя центр
        float vignette = 1.05 - distance(uv, vec2(0.5)) * 0.5;
        finalColor *= clamp(vignette, 0.95, 1.0);

        gl_FragColor = vec4(finalColor, color.a);
    """)

# Трансформ для нового шейдера
transform old_film_light:
    mesh True # ОБЯЗАТЕЛЬНО для шейдеров в Ren'Py
    shader "custom.old_film2"