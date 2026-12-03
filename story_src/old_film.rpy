init python:
    renpy.register_shader("custom.old_film", variables="""
        uniform float u_time;
        uniform vec2 u_model_size;
        uniform sampler2D tex0;
        varying vec2 v_tex_coord;
    """, fragment_functions="""
        float rand(vec2 co) {
            return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
        }

        float randomBlotch(float t, vec2 uv, vec2 res) {
            float seed = floor(t * 24.0); 
            vec2 p = vec2(rand(vec2(seed, 1.0)), rand(vec2(seed, 2.0)));
            float size = 0.003 * rand(vec2(seed, 3.0)); // Уменьшили размер мушек
            
            vec2 diff = (uv - p);
            diff.x *= res.x / res.y;
            
            // Сделали мушки прозрачнее
            return (dot(diff, diff) < size * size) ? 0.35 : 1.0;
        }
    """, fragment_300="""
        vec2 uv = v_tex_coord;
        vec4 color = texture2D(tex0, uv);
        
        // 1. СКОРОСТЬ
        float t = floor(u_time * 120.0);
        
        // 2. ИНТЕНСИВНОСТЬ ШУМА
        // Теперь это едва заметное, деликатное "кипение" пикселей
        float noise = (rand(uv + u_time) - 0.5) * 0.2;
        
        // 3. МУШКИ
        float blotch = randomBlotch(u_time, uv, u_model_size);
        
        vec3 finalColor = color.rgb * blotch + noise;
        
        // 4. ВИньетка (сделали еще мягче)
        float vignette = 1.1 - distance(uv, vec2(0.5)) * 1.0;
        finalColor *= clamp(vignette, 0.9, 1.0);

        gl_FragColor = vec4(finalColor, color.a);
    """)

transform old_film_on:
    mesh True # Добавьте это!
    shader "custom.old_film"