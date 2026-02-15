/**
         * ENGINE KURSOR CYBER-FLUX
         * High Performance 2D Canvas Rendering
         */

        const canvas = document.getElementById('scene-canvas');
        const ctx = canvas.getContext('2d');
        const loader = document.getElementById('loader');
        const trail = [];
        const MAX_TRAIL = 20;

        // Config
        const cfg = {
            gridSpacing: 40,       // Jarak antar titik grid
            gridDistortion: 25,    // Seberapa jauh grid terdorong
            connectionDist: 100,   // Jarak maksimum untuk garis penghubung
            particleCount: 60,     // Jumlah partikel bebas
            friction: 0.1,         // Gesekan kursor
            ease: 0.15,            // Kelancaran kursor
            color1: '#00f3ff',     // Cyan
            color2: '#ff0055'      // Magenta/Red
        };

        let width, height;
        let mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
        let cursor = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
        let velocity = { x: 0, y: 0 };
        let isHovering = false;
        let hoverTarget = null;
        
        // Screen Shake Variables
        let shake = 0;

        // --- GRID SYSTEM (Distortion Effect) ---
        class GridPoint {
            constructor(x, y) {
                this.ox = x; // Original X
                this.oy = y; // Original Y
                this.x = x;  // Current X
                this.y = y;  // Current Y
                this.vx = 0;
                this.vy = 0;
            }

            update() {
                // Hitung jarak ke mouse
                const dx = mouse.x - this.x;
                const dy = mouse.y - this.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                
                // Fisika Repulsion (Tolak menolak)
                const forceDist = 150; // Radius pengaruh
                if (dist < forceDist) {
                    const force = (forceDist - dist) / forceDist;
                    const angle = Math.atan2(dy, dx);
                    
                    // Dorong titik menjauh dari mouse
                    this.vx -= Math.cos(angle) * force * 2;
                    this.vy -= Math.sin(angle) * force * 2;
                }

                // Kembali ke posisi asli (Spring force)
                const dxO = this.ox - this.x;
                const dyO = this.oy - this.y;
                
                this.vx += dxO * 0.05;
                this.vy += dyO * 0.05;
                
                // Damping (Gesekan)
                this.vx *= 0.85;
                this.vy *= 0.85;

                this.x += this.vx;
                this.y += this.vy;
            }

            draw() {
                // Gambar titik kecil
                const size = Math.abs(this.ox - this.x) * 0.1 + 1; // Makin terdorong, makin besar
                ctx.fillStyle = isHovering ? cfg.color2 : 'rgba(0, 243, 255, 0.3)';
                ctx.fillRect(this.x, this.y, size, size);
            }
        }

        // --- PARTICLE SYSTEM (Plexus Effect) ---
        class Particle {
            constructor() {
                this.reset();
            }
            
            reset() {
                this.x = Math.random() * width;
                this.y = Math.random() * height;
                this.vx = (Math.random() - 0.5) * 1.5;
                this.vy = (Math.random() - 0.5) * 1.5;
                this.size = Math.random() * 2 + 1;
            }

            update() {
                this.x += this.vx;
                this.y += this.vy;

                // Pantulan dinding
                if (this.x < 0 || this.x > width) this.vx *= -1;
                if (this.y < 0 || this.y > height) this.vy *= -1;

                // Interaksi Mouse (tarik sedikit)
                const dx = mouse.x - this.x;
                const dy = mouse.y - this.y;
                const dist = Math.sqrt(dx*dx + dy*dy);
                
                if (dist < 200) {
                    this.x += dx * 0.01;
                    this.y += dy * 0.01;
                }
            }

            draw() {
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
                ctx.fillStyle = isHovering ? cfg.color2 : cfg.color1;
                ctx.fill();
            }
        }

        let gridPoints = [];
        let particles = [];

        function init() {
            resize();
            // Buat Grid
            gridPoints = [];
            for (let y = 0; y < height; y += cfg.gridSpacing) {
                for (let x = 0; x < width; x += cfg.gridSpacing) {
                    gridPoints.push(new GridPoint(x, y));
                }
            }
            // Buat Partikel
            particles = [];
            for (let i = 0; i < cfg.particleCount; i++) {
                particles.push(new Particle());
            }
            
            // Hapus loader
            setTimeout(() => {
                loader.style.opacity = '0';
                setTimeout(() => loader.remove(), 1000);
            }, 500);
        }

        function resize() {
            width = canvas.width = window.innerWidth;
            height = canvas.height = window.innerHeight;
            // Re-init grid on resize to fit screen
            if(gridPoints.length > 0) init();
        }

        window.addEventListener('resize', resize);
        
        // Mouse Events
        document.addEventListener('mousemove', e => {
            mouse.x = e.clientX;
            mouse.y = e.clientY;
            
            // Hover Detection
            const target = e.target.closest('.interactive-target');
            if (target) {
                isHovering = true;
                hoverTarget = target;
                if (!target.classList.contains('glitch-active')) {
                    target.classList.add('glitch-active');
                }
            } else {
                isHovering = false;
                hoverTarget = null;
                document.querySelectorAll('.glitch-active').forEach(el => el.classList.remove('glitch-active'));
            }
        });

        document.addEventListener('mousedown', () => {
            shake = 10; // Trigger screen shake
            // Ledakan partikel (ubah arah acak)
            particles.forEach(p => {
                p.vx = (Math.random() - 0.5) * 20;
                p.vy = (Math.random() - 0.5) * 20;
            });
        });

        // --- DRAWING FUNCTIONS ---

        function drawLines() {
            // Gambar garis antar partikel jika dekat
            for (let i = 0; i < particles.length; i++) {
                for (let j = i + 1; j < particles.length; j++) {
                    const dx = particles[i].x - particles[j].x;
                    const dy = particles[i].y - particles[j].y;
                    const dist = Math.sqrt(dx * dx + dy * dy);

                    if (dist < cfg.connectionDist) {
                        ctx.beginPath();
                        ctx.moveTo(particles[i].x, particles[i].y);
                        ctx.lineTo(particles[j].x, particles[j].y);
                        // Opacity berdasarkan jarak
                        const alpha = 1 - (dist / cfg.connectionDist);
                        ctx.strokeStyle = isHovering 
                            ? `rgba(255, 0, 85, ${alpha * 0.5})` 
                            : `rgba(0, 243, 255, ${alpha * 0.5})`;
                        ctx.lineWidth = 1;
                        ctx.stroke();
                    }
                }
                
                // Juga hubungkan partikel ke mouse jika dekat
                const dx = particles[i].x - cursor.x;
                const dy = particles[i].y - cursor.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < cfg.connectionDist) {
                    ctx.beginPath();
                    ctx.moveTo(particles[i].x, particles[i].y);
                    ctx.lineTo(cursor.x, cursor.y);
                    const alpha = 1 - (dist / cfg.connectionDist);
                    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
                    ctx.lineWidth = 0.5;
                    ctx.stroke();
                }
            }
        }

        function drawCursor() {
            let targetX = mouse.x;
            let targetY = mouse.y;
            let magnetic = false;

            if (isHovering && hoverTarget) {
                const rect = hoverTarget.getBoundingClientRect();
                targetX += (rect.left + rect.width / 2 - targetX) * 0.3;
                targetY += (rect.top + rect.height / 2 - targetY) * 0.3;
                magnetic = true;
            }

            cursor.x += (targetX - cursor.x) * 0.12;
            cursor.y += (targetY - cursor.y) * 0.12;

            // ===== SIMPAN TRAIL (RIBBON) =====
            trail.push({ x: cursor.x, y: cursor.y });
            if (trail.length > MAX_TRAIL) trail.shift();

            // ===== RIBBON / KOMET GARIS =====
            if (trail.length > 1) {
                ctx.beginPath();
                ctx.moveTo(trail[0].x, trail[0].y);

                for (let i = 1; i < trail.length - 1; i++) {
                    const xc = (trail[i].x + trail[i + 1].x) / 2;
                    const yc = (trail[i].y + trail[i + 1].y) / 2;
                    ctx.quadraticCurveTo(trail[i].x, trail[i].y, xc, yc);
                }

                const gradient = ctx.createLinearGradient(
                    trail[0].x, trail[0].y,
                    cursor.x, cursor.y
                );
                gradient.addColorStop(0, 'rgba(0,243,255,0)');
                gradient.addColorStop(1, magnetic
                    ? 'rgba(255,0,85,0.6)'
                    : 'rgba(0,243,255,0.5)'
                );

                ctx.strokeStyle = gradient;
                ctx.lineWidth = magnetic ? 4 : 2;
                ctx.lineCap = 'round';
                ctx.stroke();
            }

            // ===== CORE DRONE CURSOR =====
            const time = Date.now() * 0.002;
            const size = magnetic ? 22 : 16;

            ctx.shadowBlur = 20;
            ctx.shadowColor = magnetic ? cfg.color2 : cfg.color1;

            // Hexagon (rotasi searah jarum jam)
            drawPolygon(
                cursor.x,
                cursor.y,
                size,
                6,
                -time,
                magnetic ? cfg.color2 : cfg.color1,
                2
            );

            // Segitiga (rotasi berlawanan arah)
            drawPolygon(
                cursor.x,
                cursor.y,
                size * 0.6,
                3,
                time * 1.5,
                '#ffffff',
                1.5
            );

            // Titik tengah
            ctx.beginPath();
            ctx.arc(cursor.x, cursor.y, 2, 0, Math.PI * 2);
            ctx.fillStyle = '#fff';
            ctx.fill();

            ctx.shadowBlur = 0;
        }


        function drawPolygon(x, y, radius, sides, rotation, color, lineWidth = 2) {
            ctx.beginPath();
            for (let i = 0; i < sides; i++) {
                const angle = rotation + (i * 2 * Math.PI / sides);
                const px = x + radius * Math.cos(angle);
                const py = y + radius * Math.sin(angle);
                i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.strokeStyle = color;
            ctx.lineWidth = lineWidth;
            ctx.stroke();
        }


        // --- MAIN LOOP ---
        function animate() {
            // Screen Shake logic
            let shakeX = 0, shakeY = 0;
            if (shake > 0) {
                shakeX = (Math.random() - 0.5) * shake;
                shakeY = (Math.random() - 0.5) * shake;
                shake *= 0.9; // Kurangi shake
                if (shake < 0.5) shake = 0;
            }

            ctx.save();
            ctx.clearRect(0, 0, width, height);
            ctx.translate(shakeX, shakeY);

            // 1. Update & Draw Grid
            gridPoints.forEach(point => {
                point.update();
                point.draw();
            });

            // 2. Update & Draw Particles
            particles.forEach(p => {
                p.update();
                p.draw();
            });

            // 3. Draw Connecting Lines
            drawLines();

            // 4. Draw Main Cursor
            drawCursor();

            ctx.restore();
            requestAnimationFrame(animate);
        }

        // Start
        init();
        animate();
