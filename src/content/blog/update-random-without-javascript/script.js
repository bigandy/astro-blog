const button = document.getElementById("random-2");
const wrapper = document.getElementById("ex-2");
let count = 0;
button.addEventListener("click", () => {
	wrapper.data.clicks = count;
	count++;
});
