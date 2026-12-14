/**
 * Round 11 WebGL: the one quad program (instanced, textured). Vertex corners come from gl_VertexID (TRIANGLE_STRIP order),
 * instance attributes are at locations 0 (dst px), 1 (uv) and 2 (premultiplied tint). Device px in, clip space out.
 */

export const QUAD_VERT = `#version 300 es
layout(location = 0) in vec4 a_dst;   // device px: x, y, w, h (already snapped by the caller)
layout(location = 1) in vec4 a_uv;    // u0, v0, u1, v1 (u0 > u1 means a horizontal flip)
layout(location = 2) in vec4 a_tint;  // premultiplied rgba
uniform vec2 u_viewport;              // device width, height
out vec2 v_uv;
out vec4 v_tint;
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  vec2 px = a_dst.xy + corner * a_dst.zw;
  gl_Position = vec4(px.x / u_viewport.x * 2.0 - 1.0, 1.0 - px.y / u_viewport.y * 2.0, 0.0, 1.0);
  v_uv = mix(a_uv.xy, a_uv.zw, corner);
  v_tint = a_tint;
}
`;

export const QUAD_FRAG = `#version 300 es
precision mediump float;
uniform sampler2D u_tex;
in vec2 v_uv;
in vec4 v_tint;
out vec4 o_color;
void main() {
  o_color = texture(u_tex, v_uv) * v_tint;
}
`;

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const sh = gl.createShader(type);
  if (!sh) throw new Error('quad shader: createShader failed');
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error(`quad shader compile failed: ${log}`);
  }
  return sh;
}

/** Compile and link a program; throws with the info log on failure (never silent). */
export function linkProgram(gl: WebGL2RenderingContext, vert: string, frag: string): WebGLProgram {
  const vs = compile(gl, gl.VERTEX_SHADER, vert);
  const fs = compile(gl, gl.FRAGMENT_SHADER, frag);
  const prog = gl.createProgram();
  if (!prog) throw new Error('quad shader: createProgram failed');
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`quad program link failed: ${log}`);
  }
  return prog;
}
