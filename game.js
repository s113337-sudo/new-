const scene = new THREE.Scene();
const loader = new THREE.CubeTextureLoader();
const texture = loader.load([
    'https://threejs.org/examples/textures/cube/MilkyWay/px.jpg',
    'https://threejs.org/examples/textures/cube/MilkyWay/nx.jpg',
    'https://threejs.org/examples/textures/cube/MilkyWay/py.jpg',
    'https://threejs.org/examples/textures/cube/MilkyWay/ny.jpg',
    'https://threejs.org/examples/textures/cube/MilkyWay/pz.jpg',
    'https://threejs.org/examples/textures/cube/MilkyWay/nz.jpg',
]);
scene.background = texture;
const camera = new THREE.PerspectiveCamera( 75, window.innerWidth / window.innerHeight, 0.1, 1000 );
const renderer = new THREE.WebGLRenderer();
renderer.setSize( window.innerWidth, window.innerHeight );
document.body.appendChild( renderer.domElement );

// UI Elements
const scoreElement = document.getElementById( 'score' );
const timerElement = document.getElementById( 'timer' );
const gameOverElement = document.getElementById( 'game-over' );
const finalScoreElement = document.getElementById( 'final-score' );
const powerupStatusElement = document.getElementById( 'powerup-status' );

// Game State
let score = 0;
let timeLeft = 60;
let isGameOver = false;
let isTimeFrozen = false;
let timeFreezeTimer = 0;
let difficultyMultiplier = 1.0;
let difficultyIncreased = false;

// Sound
const shootSound = new Audio('https://actions.google.com/sounds/v1/weapons/laser_blast.ogg');
shootSound.volume = 0.3;

// Particles
const particles = [];

// Function to create a texture from an emoji
function createEmojiTexture( emoji ) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    canvas.width = 64;
    canvas.height = 64;
    context.font = '48px Arial';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(emoji, 32, 32);
    const texture = new THREE.CanvasTexture(canvas);
    return texture;
}

function createExplosion(position) {
    const particleCount = 20;
    const particleGeometry = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    for (let i = 0; i < particleCount; i++) {
        const particleMaterial = new THREE.MeshBasicMaterial({
            color: 0xffff00,
            transparent: true,
            opacity: 1
        });
        const particle = new THREE.Mesh(particleGeometry, particleMaterial);
        particle.position.copy(position);

        particle.velocity = new THREE.Vector3(
            (Math.random() - 0.5) * 15,
            (Math.random() - 0.5) * 15,
            (Math.random() - 0.5) * 15
        );

        particle.life = Math.random() * 0.5 + 0.5; // 0.5 to 1.0 seconds

        particles.push(particle);
        scene.add(particle);
    }
}

const targets = [];
const targetTypes = [
    { type: 'normal', emoji: '😊', points: 10 },
    { type: 'penalty', emoji: '😠', points: -20 },
    { type: 'super_penalty', emoji: '🤢', points: -50 },
    { type: 'bonus', emoji: '🤩', points: 50 },
    { type: 'super_bonus', emoji: '🤑', points: 100 },
    { type: 'small_bonus', emoji: '😇', points: 5 },
    { type: 'time_freeze', emoji: '❄️', points: 5 }
];

function spawnTarget() {
    if (isGameOver) return;

    const type = targetTypes[Math.floor( Math.random() * targetTypes.length )];
    const material = new THREE.SpriteMaterial( { map: createEmojiTexture(type.emoji) } );
    const target = new THREE.Sprite( material );

    target.position.x = ( Math.random() - 0.5 ) * 90;
    target.position.y = ( Math.random() * 10 ) + 1;
    target.position.z = ( Math.random() - 0.5 ) * 90;
    target.scale.set(2, 2, 2);

    const userData = {
        type: type.type,
        points: type.points,
        velocity: new THREE.Vector3(
            (Math.random() - 0.5) * 10,
            Math.random() > 0.7 ? (Math.random() - 0.5) * 5 : 0, // 30% chance of vertical movement
            (Math.random() - 0.5) * 10
        )
    };

    userData.velocity.multiplyScalar(difficultyMultiplier);

    if (type.type === 'penalty') {
        userData.velocity.multiplyScalar(1.5);
    } else if (type.type === 'super_penalty') {
        userData.velocity.multiplyScalar(2.5);
    }

    target.userData = userData;
    scene.add( target );
    targets.push( target );
}

// Initial population
for (let i = 0; i < 30; i++) {
    spawnTarget();
}

camera.position.y = 1.6;

const bullets = [];

document.addEventListener( 'keydown', (event) => {
    if ( event.code === 'Space' && document.pointerLockElement === document.body && !isGameOver) {
        shootSound.currentTime = 0;
        shootSound.play();

        const bullet = new THREE.Mesh(
            new THREE.SphereGeometry( 0.1, 8, 8 ),
            new THREE.MeshBasicMaterial( { color: 0xffff00 } )
        );
        bullet.position.copy( camera.position );
        const direction = new THREE.Vector3();
        camera.getWorldDirection( direction );
        bullet.velocity = direction.multiplyScalar( 50 );
        scene.add( bullet );
        bullets.push( bullet );
    }
} );

const controls = {
    pitch: 0,
    yaw: 0,
    update() {
        camera.rotation.x = this.pitch;
        camera.rotation.y = this.yaw;
    }
};

document.addEventListener( 'mousemove', ( event ) => {
    if ( document.pointerLockElement === document.body && !isGameOver ) {
        controls.yaw -= event.movementX * 0.002;
        controls.pitch -= event.movementY * 0.002;
        controls.pitch = Math.max( -Math.PI / 2, Math.min( Math.PI / 2, controls.pitch ) );
        controls.update();
    }
} );

document.body.addEventListener( 'click', () => {
    if (!isGameOver) {
        document.body.requestPointerLock();
    }
} );

const clock = new THREE.Clock();

function endGame() {
    isGameOver = true;
    gameOverElement.style.display = 'block';
    finalScoreElement.innerText = score;
    document.exitPointerLock();
}

function animate() {
    if (isGameOver) return;

    requestAnimationFrame( animate );

    const delta = clock.getDelta();

    // Timer
    if (!isTimeFrozen) {
        timeLeft -= delta;
    }
    timerElement.innerText = `Time: ${Math.max(0, Math.ceil(timeLeft))}`;
    if (timeLeft <= 0) {
        endGame();
    }

    // Power-up Timer
    if (isTimeFrozen) {
        timeFreezeTimer -= delta;
        powerupStatusElement.innerText = `Time Frozen: ${Math.ceil(timeFreezeTimer)}s`;
        powerupStatusElement.style.display = 'block';
        if (timeFreezeTimer <= 0) {
            isTimeFrozen = false;
            powerupStatusElement.style.display = 'none';
        }
    }

    // Move targets
    if (!isTimeFrozen) {
        targets.forEach(target => {
            target.position.add(target.userData.velocity.clone().multiplyScalar(delta));

            if (target.position.x < -48 || target.position.x > 48) target.userData.velocity.x *= -1;
            if (target.position.y < 1 || target.position.y > 15) target.userData.velocity.y *= -1;
            if (target.position.z < -48 || target.position.z > 48) target.userData.velocity.z *= -1;
        });
    }

    // Handle bullets
    for ( let i = bullets.length - 1; i >= 0; i-- ) {
        const bullet = bullets[i];
        bullet.position.add( bullet.velocity.clone().multiplyScalar( delta ) );

        if ( bullet.position.length() > 1000 ) {
            scene.remove( bullet );
            bullets.splice( i, 1 );
            continue;
        }

        let hit = false;
        for ( let j = targets.length - 1; j >= 0; j-- ) {
            const target = targets[j];
            if ( bullet.position.distanceTo( target.position ) < 1.5 ) {
                score += target.userData.points;
                scoreElement.innerText = `Score: ${score}`;

                if (score >= 500 && !difficultyIncreased) {
                    difficultyIncreased = true;
                    difficultyMultiplier = 1.5;
                    targets.forEach(t => {
                        t.userData.velocity.multiplyScalar(difficultyMultiplier);
                    });
                }

                if (target.userData.type === 'time_freeze') {
                    isTimeFrozen = true;
                    timeFreezeTimer = 3; // 3 seconds
                }
                
                if (score <= -50) {
                    endGame();
                }

                createExplosion(target.position);
                scene.remove( target );
                targets.splice( j, 1 );
                hit = true;
                setTimeout(spawnTarget, 1000); // Respawn after 1 sec
                break;
            }
        }

        if (hit) {
            scene.remove(bullet);
            bullets.splice(i, 1);
        }
    }

    // Handle particles
    for (let i = particles.length - 1; i >= 0; i--) {
        const particle = particles[i];
        particle.life -= delta;

        if (particle.life <= 0) {
            scene.remove(particle);
            particles.splice(i, 1);
        } else {
            particle.position.add(particle.velocity.clone().multiplyScalar(delta));
            particle.material.opacity = particle.life; // Fade out
        }
    }

    renderer.render( scene, camera );
}

animate();

window.addEventListener( 'resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize( window.innerWidth, window.innerHeight );
} );