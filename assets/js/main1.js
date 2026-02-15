// --- KONFIGURASI GLOBAL ---
        const SETTINGS = {
            cursorLerp: 0.12, // Keluwesan gerakan kursor utama (makin kecil makin "berat")
            particleCount: 45, // Jumlah partikel plexus (jangan terlalu banyak agar performa terjaga)
            connectionDistance: 140, // Jarak maksimum untuk menghubungkan garis antar partikel
            baseSpeedHue: 180, // Warna dasar (Cyan)
            highSpeedHue: 320, // Warna saat cepat (Magenta)
            distortionIntensity: 30 // Kekuatan efek riak air
        };

        // --- SETUP DOM & CANVAS ---
        const canvas = document.getElementById('particle-canvas');
        const ctx = canvas.getContext('2d');
        const distorter = document.getElementById('distorter');
        // Mengambil referensi ke elemen filter SVG untuk dianimasikan
        const turbulenceSVG = document.getElementById('turbulenceVal');
        const displacementSVG = document.querySelector('feDisplacementMap');

        let width, height;
        let mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
        // Cursor object menyimpan posisi 'nyata' yang mengikuti mouse dengan delay
        let cursor = { x: mouse.x, y: mouse.y, vx: 0, vy: 0 };
        let isHovering = false;
        let magneticGoal = { x: 0, y: 0, active: false };

        function init() {
            width = window.innerWidth;
            height = window.innerHeight;
            canvas.width = width;
            canvas.height = height;
        }
        window.addEventListener('resize', init);
        init();

        // --- MOUSE TRACKING CORE ---
        document.addEventListener('mousemove', (e) => {
            mouse.x = e.clientX;
            mouse.y = e.clientY;
        });

        // Magnetic Button Logic
        const magneticBtns = document.querySelectorAll('.magnetic-btn');
        magneticBtns.forEach(btn => {
            btn.addEventListener('mouseenter', (e) => {
                isHovering = true;
                const rect = btn.getBoundingClientRect();
                magneticGoal.x = rect.left + rect.width / 2;
                magneticGoal.y = rect.top + rect.height / 2;
                magneticGoal.active = true;
                // Memperbesar area distorsi saat hover
                distorter.style.width = '300px';
                distorter.style.height = '300px';
            });

            btn.addEventListener('mouseleave', () => {
                isHovering = false;
                magneticGoal.active = false;
                distorter.style.width = '200px';
                distorter.style.height = '200px';
            });
        });


        // --- PARTICLE SYSTEM (PLEXUS) ---
        let particles = [];

        class Particle {
            constructor() {
                this.x = Math.random() * width;
                this.y = Math.random() * height;
                this.size = Math.random() * 2 + 1;
                // Kecepatan dasar acak
                this.baseVx = (Math.random() - 0.5) * 1.5;
                this.baseVy = (Math.random() - 0.5) * 1.5;
                this.vx = this.baseVx;
                this.vy = this.baseVy;
                this.hue = SETTINGS.baseSpeedHue;
            }

            update(cursorSpeed, cursorHue) {
                // Partikel tertarik sedikit ke arah kursor utama
                const dx = cursor.x - this.x;
                const dy = cursor.y - this.y;
                const dist = Math.sqrt(dx * dx + dy * dy);

                // Gravitasi ringan ke kursor jika dekat
                if(dist < 300) {
                    this.vx += dx * 0.0005;
                    this.vy += dy * 0.0005;
                }

                // Kembalikan ke kecepatan dasar agar tidak melesat terlalu jauh
                this.vx = this.vx * 0.96 + this.baseVx * 0.04;
                this.vy = this.vy * 0.96 + this.baseVy * 0.04;

                this.x += this.vx;
                this.y += this.vy;

                // Pantulan dinding layar
                if (this.x < 0 || this.x > width) this.vx *= -1;
                if (this.y < 0 || this.y > height) this.vy *= -1;
                
                // Warna partikel mengikuti kecepatan kursor
                this.hue = cursorHue;
            }

            draw(ctx) {
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
                ctx.fillStyle = `hsla(${this.hue}, 100%, 60%, 0.8)`;
                ctx.shadowBlur = 10;
                ctx.shadowColor = `hsla(${this.hue}, 100%, 60%, 1)`;
                ctx.fill();
                ctx.shadowBlur = 0;
            }
        }

        // Inisialisasi Partikel
        for (let i = 0; i < SETTINGS.particleCount; i++) {
            particles.push(new Particle());
        }


        // --- UTILITY FUNCTION ---
        // Lerp (Linear Interpolation) untuk gerakan halus
        function lerp(start, end, amt) {
            return (1 - amt) * start + amt * end;
        }

        // --- MAIN ANIMATION LOOP ---
        let turbulenceSeed = 0;

        function animate() {
            ctx.clearRect(0, 0, width, height);

            // 1. HITUNG POSISI TARGET CURSOR
            let targetX = mouse.x;
            let targetY = mouse.y;
            let currentLerp = SETTINGS.cursorLerp;

            if (magneticGoal.active) {
                // Jika dekat tombol, targetnya adalah tengah tombol
                targetX = magneticGoal.x;
                targetY = magneticGoal.y;
                currentLerp = 0.2; // Lebih responsif saat snap ke magnet
            }

            // 2. FISIKA CURSOR UTAMA (LERP)
            const oldX = cursor.x;
            const oldY = cursor.y;
            cursor.x = lerp(cursor.x, targetX, currentLerp);
            cursor.y = lerp(cursor.y, targetY, currentLerp);
            
            // Hitung kecepatan kursor saat ini
            cursor.vx = cursor.x - oldX;
            cursor.vy = cursor.y - oldY;
            const speed = Math.sqrt(cursor.vx * cursor.vx + cursor.vy * cursor.vy);

            // Hitung Hue berdasarkan kecepatan (0->180(cyan), Cepat->320(magenta))
            const speedMultiplier = Math.min(speed * 5, SETTINGS.highSpeedHue - SETTINGS.baseSpeedHue);
            const currentHue = SETTINGS.baseSpeedHue + speedMultiplier;

            // 3. UPDATE ELEMEN DISTORSI (SVG & CSS)
            // Pindahkan elemen distorter ke posisi kursor
            distorter.style.transform = `translate(${cursor.x}px, ${cursor.y}px) translate(-50%, -50%)`;
            
            // Animasikan SVG filter agar riak air terlihat mengalir
            turbulenceSeed += 0.01 + (speed * 0.002); // Makin cepat kursor, makin cepat riaknya
            // BaseFrequency diubah sedikit berdasarkan speed untuk riak yang lebih "rapat" saat cepat
            const newFreq = 0.015 + (speed * 0.0005); 
            turbulenceSVG.setAttribute('baseFrequency', `${newFreq} ${newFreq}`);
            turbulenceSVG.setAttribute('seed', turbulenceSeed);
            // Skala distorsi meningkat saat bergerak cepat
            displacementSVG.setAttribute('scale', SETTINGS.distortionIntensity + speed * 2);


            // 4. GAMBAR CURSOR INTI
            ctx.beginPath();
            ctx.arc(cursor.x, cursor.y, 5, 0, Math.PI*2);
            ctx.fillStyle = "#fff";
            ctx.shadowBlur = 15;
            ctx.shadowColor = "#fff";
            ctx.fill();


            // 5. UPDATE & GAMBAR PARTIKEL + PLEXUS CONNECTIONS
            // Loop ganda untuk menghubungkan partikel yang berdekatan
            for (let i = 0; i < particles.length; i++) {
                particles[i].update(speed, currentHue);
                particles[i].draw(ctx);

                // Plexus Logic: Cek jarak dengan partikel lain
                for (let j = i + 1; j < particles.length; j++) {
                    const dx = particles[i].x - particles[j].x;
                    const dy = particles[i].y - particles[j].y;
                    const distance = Math.sqrt(dx * dx + dy * dy);

                    if (distance < SETTINGS.connectionDistance) {
                        // Hitung opasitas garis berdasarkan jarak (makin dekat makin jelas)
                        const opacity = 1 - (distance / SETTINGS.connectionDistance);
                        ctx.beginPath();
                        ctx.moveTo(particles[i].x, particles[i].y);
                        ctx.lineTo(particles[j].x, particles[j].y);
                        // Warna garis gradasi antar dua partikel
                        const gradient = ctx.createLinearGradient(particles[i].x, particles[i].y, particles[j].x, particles[j].y);
                        gradient.addColorStop(0, `hsla(${particles[i].hue}, 100%, 50%, ${opacity})`);
                        gradient.addColorStop(1, `hsla(${particles[j].hue}, 100%, 50%, ${opacity})`);
                        
                        ctx.strokeStyle = gradient;
                        ctx.lineWidth = 1.5 * opacity;
                        // Menggunakan blend mode 'lighter' untuk efek energi bertumpuk
                        ctx.globalCompositeOperation = 'lighter';
                        ctx.stroke();
                        ctx.globalCompositeOperation = 'source-over';
                    }
                }
            }

            // Hubungkan juga partikel terdekat ke kursor utama
             for (let i = 0; i < particles.length; i++) {
                 const dx = particles[i].x - cursor.x;
                 const dy = particles[i].y - cursor.y;
                 const distance = Math.sqrt(dx * dx + dy * dy);
                 if(distance < SETTINGS.connectionDistance * 1.2) {
                     const opacity = 1 - (distance / (SETTINGS.connectionDistance * 1.2));
                     ctx.beginPath();
                     ctx.moveTo(cursor.x, cursor.y);
                     ctx.lineTo(particles[i].x, particles[i].y);
                     ctx.strokeStyle = `hsla(${currentHue}, 100%, 70%, ${opacity})`;
                     ctx.lineWidth = 2 * opacity;
                     ctx.globalCompositeOperation = 'lighter';
                     ctx.stroke();
                     ctx.globalCompositeOperation = 'source-over';
                 }
             }


            requestAnimationFrame(animate);
        }

        animate();
